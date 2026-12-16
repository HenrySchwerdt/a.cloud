use axum::body::Body;
use axum::response::Response;

use crate::error::DavError;
use crate::path::{Area, encode_segment};
use crate::report::{collect, render};
use crate::state::Call;
use crate::xml::request::{read_xml, search};

pub(crate) async fn handle(call: Call, body: Body) -> Result<Response, DavError> {
    let xml = read_xml(call.headers(), body).await?;
    let query = search(xml.as_ref())?;
    let files = &call.cloud().files;
    let found = match (&query.term, query.favorite) {
        (_, true) => files.starred(call.user_id()).await?,
        (Some(term), false) => {
            let limit = i64::try_from(query.limit).unwrap_or(i64::MAX);
            files.search(call.user_id(), term, limit).await?
        }
        (None, false) => return Err(DavError::bad_request("The search has no term to look for")),
    };
    let scope: &[String] = if call.route.area == Area::Files {
        &call.route.segments
    } else {
        &[]
    };
    let matches = collect(&call, found, scope).await?;
    render(
        &call,
        &files_base(&call),
        &query.props,
        &matches,
        0,
        Some(query.limit),
    )
    .await
}

fn files_base(call: &Call) -> String {
    let mut base = String::from("/remote.php/dav/files/");
    encode_segment(&mut base, &call.user.username);
    base.push('/');
    base
}
