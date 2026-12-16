use acloud_core::Error;
use acloud_core::collections::{Kind, MAX_OBJECT_BYTES, Object, Transfer};
use axum::body::Body;
use axum::http::header::{CONTENT_LENGTH, CONTENT_TYPE, ETAG, LAST_MODIFIED};
use axum::http::{HeaderValue, StatusCode};
use axum::response::Response;

use super::access::resolve;
use super::kind_of;
use super::schedule;
use crate::conditions::{unquote, write_condition};
use crate::date::http_date;
use crate::error::DavError;
use crate::headers::{plain, quoted, value};
use crate::path::parse_destination;
use crate::state::Call;
use crate::xml::request::read_limited;

fn object_target(call: &Call) -> Result<(&str, &str), DavError> {
    match call.route.segments.as_slice() {
        [collection, object] => Ok((collection, object)),
        _ => Err(DavError::method_not_allowed(
            "Objects live inside a calendar or address book",
        )),
    }
}

fn content_type(object: &Object, is_calendar: bool) -> String {
    if is_calendar {
        format!(
            "text/calendar; charset=utf-8; component={}",
            object.component.to_lowercase()
        )
    } else {
        "text/vcard; charset=utf-8".to_owned()
    }
}

pub(crate) async fn get(call: Call, is_head: bool) -> Result<Response, DavError> {
    let (collection, object_uri) = object_target(&call)?;
    let kind = kind_of(&call);
    if collection == "inbox" && kind == acloud_core::collections::Kind::Calendar {
        return schedule::get(&call, object_uri, is_head).await;
    }
    let access = resolve(&call, collection).await?;
    let object = access.object(
        call.cloud()
            .collections
            .object(access.owner, kind, &access.uri, object_uri)
            .await?,
    )?;
    let mut response = Response::new(if is_head {
        Body::empty()
    } else {
        Body::from(object.data.clone())
    });
    let headers = response.headers_mut();
    headers.insert(ETAG, value(&quoted(&object.etag)));
    headers.insert(LAST_MODIFIED, value(&http_date(object.modified_at)));
    headers.insert(CONTENT_LENGTH, value(&object.size.to_string()));
    headers.insert(
        CONTENT_TYPE,
        value(&content_type(
            &object,
            crate::cal::propfind::is_calendar(kind),
        )),
    );
    headers.insert(
        "x-content-type-options",
        HeaderValue::from_static("nosniff"),
    );
    Ok(response)
}

fn unique_uid(error: Error, collection: &str) -> DavError {
    match error {
        Error::AlreadyExists(uid) => DavError::conflict(format!(
            "The UID {uid} is already used by another object in {collection} (no-uid-conflict)"
        )),
        other => other.into(),
    }
}

async fn scheduled_put(
    call: &Call,
    access: &super::access::Resolved,
    object_uri: &str,
    mut data: String,
) -> Result<(String, Option<acloud_core::calendar::Prepared>), DavError> {
    let kind = kind_of(call);
    let existing = call
        .cloud()
        .collections
        .object(access.owner, kind, &access.uri, object_uri)
        .await
        .ok();
    if let Some(old) = &existing {
        access.require_full(old)?;
    }
    if kind != Kind::Calendar {
        return Ok((data, None));
    }
    let owner = call.cloud().calendars.user_by_id(access.owner).await?;
    let found = call
        .cloud()
        .calendars
        .prepare(
            &owner,
            existing.as_ref().map(|old| old.data.as_str()),
            Some(&data),
        )
        .await?;
    if let Some(text) = &found.text {
        data.clone_from(text);
    }
    Ok((data, Some(found)))
}

async fn scheduled_delete(
    call: &Call,
    access: &super::access::Resolved,
    object: &str,
    wanted: Option<&str>,
) -> Result<(), DavError> {
    let kind = kind_of(call);
    access.require_write()?;
    let old = call
        .cloud()
        .collections
        .object(access.owner, kind, &access.uri, object)
        .await?;
    access.require_full(&old)?;
    let prepared = if kind == Kind::Calendar {
        let owner = call.cloud().calendars.user_by_id(access.owner).await?;
        Some(
            call.cloud()
                .calendars
                .prepare(&owner, Some(&old.data), None)
                .await?,
        )
    } else {
        None
    };
    call.cloud()
        .collections
        .remove(access.owner, kind, &access.uri, object, wanted)
        .await?;
    if let Some(found) = &prepared {
        call.cloud().calendars.deliver(found).await;
    }
    Ok(())
}

pub(crate) async fn put(call: Call, body: Body) -> Result<Response, DavError> {
    let (collection, object_uri) = match object_target(&call) {
        Ok(target) => target,
        Err(error) => return Err(crate::xml::request::refuse(body, error).await),
    };
    let bytes = read_limited(call.headers(), body, MAX_OBJECT_BYTES).await?;
    let data =
        String::from_utf8(bytes).map_err(|_| DavError::bad_request("The object is not UTF-8"))?;
    let condition = write_condition(call.headers(), true);
    let kind = kind_of(&call);
    if matches!(collection, "inbox" | "outbox") && kind == Kind::Calendar {
        return Err(DavError::forbidden(
            "Scheduling messages are written by the server",
        ));
    }
    let access = resolve(&call, collection).await?;
    access.require_write()?;
    let (data, prepared) = scheduled_put(&call, &access, object_uri, data).await?;
    let stored = call
        .cloud()
        .collections
        .put(
            access.owner,
            kind,
            &access.uri,
            object_uri,
            &data,
            condition,
        )
        .await
        .map_err(|error| unique_uid(error, collection))?;
    if let Some(found) = &prepared {
        call.cloud().calendars.deliver(found).await;
    }
    let status = if stored.is_created {
        StatusCode::CREATED
    } else {
        StatusCode::NO_CONTENT
    };
    let mut response = plain(status);
    response
        .headers_mut()
        .insert(ETAG, value(&quoted(&stored.object.etag)));
    Ok(response)
}

pub(crate) async fn transfer(call: Call, is_move: bool) -> Result<Response, DavError> {
    let [from, object] = call.route.segments.as_slice() else {
        return Err(DavError::method_not_allowed(
            "Only objects can be copied or moved",
        ));
    };
    let raw = call
        .header("destination")
        .ok_or_else(|| DavError::bad_request("The Destination header is required"))?;
    let destination = parse_destination(raw, call.header("host"))?;
    let same_home = destination.area == call.route.area && destination.is_owned_by(&call.user);
    let [to, new_object] = destination.segments.as_slice() else {
        return Err(DavError::bad_request(
            "The destination must be an object in a collection",
        ));
    };
    if !same_home {
        return Err(DavError::forbidden(
            "Objects can only go to your own calendars or address books",
        ));
    }
    if from.contains("_shared_by_") || to.contains("_shared_by_") {
        return Err(DavError::forbidden(
            "Objects cannot be copied or moved to or from shared calendars or address books",
        ));
    }
    let is_overwrite = call
        .header("overwrite")
        .is_none_or(|value| !value.trim().eq_ignore_ascii_case("f"));
    let plan = Transfer {
        from,
        object,
        to,
        new_object,
        is_move,
        is_overwrite,
    };
    let stored = call
        .cloud()
        .collections
        .transfer(call.user_id(), kind_of(&call), plan)
        .await
        .map_err(|error| unique_uid(error, to))?;
    let status = if stored.is_created {
        StatusCode::CREATED
    } else {
        StatusCode::NO_CONTENT
    };
    let mut response = plain(status);
    response
        .headers_mut()
        .insert(ETAG, value(&quoted(&stored.object.etag)));
    Ok(response)
}

pub(crate) async fn delete(call: Call) -> Result<Response, DavError> {
    let kind = kind_of(&call);
    match call.route.segments.as_slice() {
        [collection] if collection.contains("_shared_by_") => {
            call.cloud()
                .collections
                .leave(call.user_id(), kind, collection)
                .await?;
            Ok(plain(StatusCode::NO_CONTENT))
        }
        [collection]
            if matches!(collection.as_str(), "inbox" | "outbox") && kind == Kind::Calendar =>
        {
            Err(DavError::forbidden(
                "The scheduling boxes cannot be deleted",
            ))
        }
        [collection] => {
            call.cloud()
                .collections
                .delete(call.user_id(), kind, collection)
                .await?;
            Ok(plain(StatusCode::NO_CONTENT))
        }
        [collection, object] if collection == "inbox" && kind == Kind::Calendar => {
            schedule::delete(&call, object).await
        }
        [collection, object] => {
            let access = resolve(&call, collection).await?;
            let wanted = call
                .header("if-match")
                .map(unquote)
                .filter(|tag| *tag != "*");
            scheduled_delete(&call, &access, object, wanted).await?;
            Ok(plain(StatusCode::NO_CONTENT))
        }
        _ => Err(DavError::method_not_allowed("The home cannot be deleted")),
    }
}
