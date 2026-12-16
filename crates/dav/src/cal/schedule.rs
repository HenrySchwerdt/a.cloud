use acloud_core::calendar::Message;
use axum::body::Body;
use axum::http::header::{CONTENT_LENGTH, CONTENT_TYPE, ETAG};
use axum::http::{HeaderValue, StatusCode};
use axum::response::Response;

use crate::date::http_date;
use crate::error::DavError;
use crate::headers::{plain, quoted, value};
use crate::path::encode_segment;
use crate::propfind::{Depth, Plan};
use crate::props::Known;
use crate::render::{Ctx, Multistatus, Resource};
use crate::state::Call;
use crate::xml::request::read_limited;
use crate::xml::write::{escape_into, int_element, text_element};

const MAX_REQUEST: usize = 256 * 1024;

struct Box_<'a> {
    base: &'a str,
    leaf: &'a str,
    marker: &'a str,
    name: &'a str,
}

impl Resource for Box_<'_> {
    fn write_href(&self, out: &mut String) {
        out.push_str(self.base);
        out.push_str(self.leaf);
        out.push('/');
    }

    fn write_prop(&self, prop: Known, _: &Ctx<'_>, out: &mut String) -> bool {
        match prop {
            Known::ResourceType => {
                out.push_str("<d:resourcetype><d:collection/><cal:");
                out.push_str(self.marker);
                out.push_str("/></d:resourcetype>");
            }
            Known::DisplayName => text_element(out, "d:displayname", self.name),
            Known::CurrentUserPrivilegeSet => out.push_str("<d:current-user-privilege-set><d:privilege><d:read/></d:privilege><d:privilege><d:write/></d:privilege><d:privilege><d:bind/></d:privilege><d:privilege><d:unbind/></d:privilege></d:current-user-privilege-set>"),
            _ => return false,
        }
        true
    }
}

struct Item<'a> {
    prefix: &'a str,
    message: &'a Message,
    with_data: bool,
}

impl Resource for Item<'_> {
    fn write_href(&self, out: &mut String) {
        out.push_str(self.prefix);
        encode_segment(out, &self.message.uri);
    }

    fn write_prop(&self, prop: Known, _: &Ctx<'_>, out: &mut String) -> bool {
        match prop {
            Known::ResourceType => out.push_str("<d:resourcetype/>"),
            Known::ETag => {
                out.push_str("<d:getetag>\"");
                out.push_str(&self.message.id.to_string());
                out.push_str("\"</d:getetag>");
            }
            Known::ContentLength => int_element(
                out,
                "d:getcontentlength",
                i64::try_from(self.message.data.len()).unwrap_or(0),
            ),
            Known::ContentType => text_element(
                out,
                "d:getcontenttype",
                &format!(
                    "text/calendar; charset=utf-8; method={}",
                    self.message.method
                ),
            ),
            Known::LastModified => text_element(
                out,
                "d:getlastmodified",
                &http_date(self.message.created_at),
            ),
            Known::CalendarData if self.with_data => {
                out.push_str("<cal:calendar-data>");
                escape_into(out, &self.message.data.replace('\r', ""));
                out.push_str("</cal:calendar-data>");
            }
            _ => return false,
        }
        true
    }
}

pub(crate) fn push_rows(call: &Call, multistatus: &mut Multistatus<'_>, _principal: &str) {
    let base = call.route.base.as_str();
    multistatus.push(&Box_ {
        base,
        leaf: "inbox",
        marker: "schedule-inbox",
        name: "Inbox",
    });
    multistatus.push(&Box_ {
        base,
        leaf: "outbox",
        marker: "schedule-outbox",
        name: "Outbox",
    });
}

pub(crate) async fn collection(
    call: &Call,
    depth: Depth,
    plan: &Plan,
    ctx: Ctx<'_>,
    which: &str,
) -> Result<Response, DavError> {
    let base = call.route.base.as_str();
    let (marker, name) = if which == "inbox" {
        ("schedule-inbox", "Inbox")
    } else {
        ("schedule-outbox", "Outbox")
    };
    let messages = if which == "inbox" && depth == Depth::One {
        call.cloud().calendars.inbox(call.user_id()).await?
    } else {
        Vec::new()
    };
    let mut multistatus = plan.multistatus(ctx, messages.len() + 1);
    multistatus.push(&Box_ {
        base,
        leaf: which,
        marker,
        name,
    });
    let prefix = format!("{base}inbox/");
    for message in &messages {
        multistatus.push(&Item {
            prefix: &prefix,
            message,
            with_data: true,
        });
    }
    Ok(multistatus.finish())
}

pub(crate) async fn message(
    call: &Call,
    plan: &Plan,
    ctx: Ctx<'_>,
    uri: &str,
) -> Result<Response, DavError> {
    let found = call
        .cloud()
        .calendars
        .inbox_message(call.user_id(), uri)
        .await?;
    let prefix = format!("{}inbox/", call.route.base);
    let mut multistatus = plan.multistatus(ctx, 1);
    multistatus.push(&Item {
        prefix: &prefix,
        message: &found,
        with_data: true,
    });
    Ok(multistatus.finish())
}

pub(crate) async fn get(call: &Call, uri: &str, is_head: bool) -> Result<Response, DavError> {
    let found = call
        .cloud()
        .calendars
        .inbox_message(call.user_id(), uri)
        .await?;
    let mut response = Response::new(if is_head {
        Body::empty()
    } else {
        Body::from(found.data.clone())
    });
    let headers = response.headers_mut();
    headers.insert(ETAG, value(&quoted(&found.id.to_string())));
    headers.insert(CONTENT_LENGTH, value(&found.data.len().to_string()));
    headers.insert(
        CONTENT_TYPE,
        value(&format!(
            "text/calendar; charset=utf-8; method={}",
            found.method
        )),
    );
    headers.insert(
        "x-content-type-options",
        HeaderValue::from_static("nosniff"),
    );
    Ok(response)
}

pub(crate) async fn delete(call: &Call, uri: &str) -> Result<Response, DavError> {
    call.cloud()
        .calendars
        .delete_inbox_message(call.user_id(), uri)
        .await?;
    Ok(plain(StatusCode::NO_CONTENT))
}

fn field(text: &str, name: &str) -> Option<String> {
    text.replace("\r\n ", "").lines().find_map(|line| {
        let (head, rest) = line.split_once(':')?;
        (head.split(';').next()?.eq_ignore_ascii_case(name)).then(|| rest.trim().to_owned())
    })
}

fn stamp_ms(value: &str) -> Option<i64> {
    let parsed =
        chrono::NaiveDateTime::parse_from_str(value.trim_end_matches('Z'), "%Y%m%dT%H%M%S").ok()?;
    Some(parsed.and_utc().timestamp_millis())
}

fn utc(ms: i64) -> String {
    chrono::DateTime::from_timestamp_millis(ms)
        .unwrap_or_default()
        .format("%Y%m%dT%H%M%SZ")
        .to_string()
}

async fn respond(
    call: &Call,
    address: &str,
    start: i64,
    end: i64,
    out: &mut String,
) -> Result<(), DavError> {
    out.push_str("<cal:response><cal:recipient><d:href>");
    escape_into(out, address);
    out.push_str("</d:href></cal:recipient>");
    let person = match acloud_core::calendar::address_key(address) {
        Some(key) => call.cloud().calendars.user_for_address(&key).await?,
        None => None,
    };
    let Some(person) = person else {
        out.push_str(
            "<cal:request-status>3.7;Invalid calendar user</cal:request-status></cal:response>",
        );
        return Ok(());
    };
    let found = call
        .cloud()
        .calendars
        .busy(call.user_id(), &[person.id], start, end)
        .await?;
    let Some(entry) = found.first().filter(|entry| entry.is_visible) else {
        out.push_str("<cal:request-status>3.8;No authority</cal:request-status></cal:response>");
        return Ok(());
    };
    let mut data = format!(
        "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//a.cloud//Calendar//EN\nMETHOD:REPLY\nBEGIN:VFREEBUSY\nDTSTART:{}\nDTEND:{}\nATTENDEE:{address}\n",
        utc(start),
        utc(end)
    );
    for interval in &entry.intervals {
        let kind = match interval.status {
            acloud_core::calendar::BusyStatus::Busy => "BUSY",
            acloud_core::calendar::BusyStatus::Tentative => "BUSY-TENTATIVE",
        };
        data.push_str(&format!(
            "FREEBUSY;FBTYPE={kind}:{}/{}\n",
            utc(interval.start_ms),
            utc(interval.end_ms)
        ));
    }
    data.push_str("END:VFREEBUSY\nEND:VCALENDAR\n");
    out.push_str("<cal:request-status>2.0;Success</cal:request-status><cal:calendar-data>");
    escape_into(out, &data);
    out.push_str("</cal:calendar-data></cal:response>");
    Ok(())
}

pub(crate) async fn post(call: Call, body: Body) -> Result<Response, DavError> {
    if !matches!(call.route.segments.as_slice(), [outbox] if outbox == "outbox") {
        return Err(DavError::method_not_allowed(
            "Scheduling messages are posted to the outbox",
        ));
    }
    let bytes = read_limited(call.headers(), body, MAX_REQUEST).await?;
    let text =
        String::from_utf8(bytes).map_err(|_| DavError::bad_request("The message is not UTF-8"))?;
    let is_request =
        field(&text, "METHOD").is_some_and(|method| method.eq_ignore_ascii_case("REQUEST"));
    if !text.contains("BEGIN:VFREEBUSY") || !is_request {
        return Err(DavError::forbidden(
            "Only free-busy requests are posted to the outbox, events are scheduled by saving them (valid-scheduling-message)",
        ));
    }
    let (Some(start), Some(end)) = (
        field(&text, "DTSTART").as_deref().and_then(stamp_ms),
        field(&text, "DTEND").as_deref().and_then(stamp_ms),
    ) else {
        return Err(DavError::bad_request(
            "The free-busy request needs DTSTART and DTEND in UTC (valid-scheduling-message)",
        ));
    };
    let addresses: Vec<String> = text
        .replace("\r\n ", "")
        .lines()
        .filter(|line| line.to_ascii_uppercase().starts_with("ATTENDEE"))
        .filter_map(|line| {
            line.split_once(':')
                .map(|(_, address)| address.trim().to_owned())
        })
        .take(50)
        .collect();
    let mut out = String::from(
        "<?xml version=\"1.0\" encoding=\"utf-8\"?><cal:schedule-response xmlns:d=\"DAV:\" xmlns:cal=\"urn:ietf:params:xml:ns:caldav\">",
    );
    for address in &addresses {
        respond(&call, address, start, end, &mut out).await?;
    }
    out.push_str("</cal:schedule-response>");
    let mut response = Response::new(Body::from(out));
    *response.status_mut() = StatusCode::OK;
    response.headers_mut().insert(
        CONTENT_TYPE,
        HeaderValue::from_static("application/xml; charset=utf-8"),
    );
    Ok(response)
}
