use acloud_core::Error;
use acloud_core::collections::{MAX_OBJECT_BYTES, Object, Transfer};
use axum::body::Body;
use axum::http::header::{CONTENT_LENGTH, CONTENT_TYPE, ETAG, LAST_MODIFIED};
use axum::http::{HeaderValue, StatusCode};
use axum::response::Response;

use super::kind_of;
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
    let object = call
        .cloud()
        .collections
        .object(call.user_id(), kind, collection, object_uri)
        .await?;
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

pub(crate) async fn put(call: Call, body: Body) -> Result<Response, DavError> {
    let (collection, object_uri) = match object_target(&call) {
        Ok(target) => target,
        Err(error) => return Err(crate::xml::request::refuse(body, error).await),
    };
    let bytes = read_limited(call.headers(), body, MAX_OBJECT_BYTES).await?;
    let data =
        String::from_utf8(bytes).map_err(|_| DavError::bad_request("The object is not UTF-8"))?;
    let condition = write_condition(call.headers(), true);
    let stored = call
        .cloud()
        .collections
        .put(
            call.user_id(),
            kind_of(&call),
            collection,
            object_uri,
            &data,
            condition,
        )
        .await
        .map_err(|error| unique_uid(error, collection))?;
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
        [collection] => {
            call.cloud()
                .collections
                .delete(call.user_id(), kind, collection)
                .await?;
            Ok(plain(StatusCode::NO_CONTENT))
        }
        [collection, object] => {
            let wanted = call
                .header("if-match")
                .map(unquote)
                .filter(|tag| *tag != "*");
            call.cloud()
                .collections
                .remove(call.user_id(), kind, collection, object, wanted)
                .await?;
            Ok(plain(StatusCode::NO_CONTENT))
        }
        _ => Err(DavError::method_not_allowed("The home cannot be deleted")),
    }
}
