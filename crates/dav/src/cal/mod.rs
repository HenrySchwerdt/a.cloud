pub(crate) mod access;
mod collections;
mod filters;
mod objects;
pub(crate) mod propfind;
mod report;
mod rows;
#[cfg(test)]
mod rows_tests;
mod schedule;

use acloud_core::collections::Kind;
use axum::body::Body;
use axum::response::Response;

use crate::error::DavError;
use crate::path::{Area, encode_path};
use crate::state::Call;

pub(crate) fn kind_of(call: &Call) -> Kind {
    if call.route.area == Area::Calendars {
        Kind::Calendar
    } else {
        Kind::AddressBook
    }
}

pub(crate) fn principal_href(call: &Call) -> String {
    format!(
        "/remote.php/dav/principals/users/{}/",
        encode_path("", std::slice::from_ref(&call.user.username))
    )
}

pub(crate) fn collection_href(call: &Call, uri: &str) -> String {
    let mut href = encode_path(&call.route.base, &[uri.to_owned()]);
    href.push('/');
    href
}

fn unsupported(call: &Call) -> DavError {
    DavError::method_not_allowed(format!(
        "The {} method is not allowed here",
        call.parts.method
    ))
}

pub(crate) async fn methods(call: Call, body: Body) -> Result<Response, DavError> {
    match call.parts.method.as_str() {
        "PROPFIND" => crate::propfind::handle(call, body).await,
        "PROPPATCH" => collections::proppatch(call, body).await,
        "MKCALENDAR" => collections::make(call, body, Kind::Calendar).await,
        "MKCOL" => {
            let kind = kind_of(&call);
            collections::make(call, body, kind).await
        }
        "DELETE" => objects::delete(call).await,
        "GET" => objects::get(call, false).await,
        "HEAD" => objects::get(call, true).await,
        "PUT" => objects::put(call, body).await,
        "REPORT" => report::handle(call, body).await,
        "POST" => schedule::post(call, body).await,
        "COPY" => objects::transfer(call, false).await,
        "MOVE" => objects::transfer(call, true).await,
        _ => Err(unsupported(&call)),
    }
}
