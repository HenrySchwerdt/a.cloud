use std::collections::{HashMap, HashSet};

use acloud_core::locks::Lock;

use crate::error::DavError;
use crate::path::encode_path;
use crate::resolve::find;
use crate::state::Call;
use crate::xml::write::escape_into;

pub(crate) struct LockView {
    pub root_href: String,
    pub is_infinite: bool,
    pub xml: String,
}

#[derive(Clone)]
pub(crate) struct Subject {
    pub segments: Vec<String>,
    pub etag: Option<String>,
}

impl Subject {
    pub(crate) fn new(segments: &[String], etag: Option<&str>) -> Self {
        Self {
            segments: segments.to_vec(),
            etag: etag.map(str::to_owned),
        }
    }
}

pub(crate) fn write_active(lock: &Lock, root_href: &str, show_token: bool, out: &mut String) {
    out.push_str("<d:activelock><d:locktype><d:write/></d:locktype><d:lockscope>");
    out.push_str(if lock.is_exclusive {
        "<d:exclusive/>"
    } else {
        "<d:shared/>"
    });
    out.push_str("</d:lockscope><d:depth>");
    out.push_str(if lock.is_infinite { "Infinity" } else { "0" });
    out.push_str("</d:depth>");
    out.push_str(&lock.owner_info);
    out.push_str(&format!("<d:timeout>Second-{}</d:timeout>", lock.timeout));
    if show_token {
        out.push_str("<d:locktoken><d:href>");
        out.push_str(&lock.token);
        out.push_str("</d:href></d:locktoken>");
    }
    out.push_str("<d:lockroot><d:href>");
    escape_into(out, root_href);
    out.push_str("</d:href></d:lockroot></d:activelock>");
}

async fn anchor(call: &Call, segments: &[String]) -> Result<Option<(i64, bool)>, DavError> {
    if let Some(entry) = find(call, segments).await? {
        return Ok(Some((entry.node.id, true)));
    }
    let Some((_, parent)) = segments.split_last() else {
        return Ok(None);
    };
    Ok(find(call, parent)
        .await?
        .map(|entry| (entry.node.id, false)))
}

async fn live_tokens(
    call: &Call,
    pairs: Vec<(Vec<String>, String)>,
) -> Result<HashSet<(String, Vec<String>)>, DavError> {
    let mut anchors: HashMap<Vec<String>, Option<(i64, bool)>> = HashMap::new();
    let mut live = HashSet::new();
    for (segments, token) in pairs {
        if !anchors.contains_key(&segments) {
            let found = anchor(call, &segments).await?;
            anchors.insert(segments.clone(), found);
        }
        let Some(Some((node_id, is_own))) = anchors.get(&segments) else {
            continue;
        };
        if call
            .cloud()
            .locks
            .token_applies(&token, *node_id, *is_own)
            .await?
        {
            live.insert((token, segments));
        }
    }
    Ok(live)
}

pub(crate) async fn check_if(call: &Call, subjects: &[Subject]) -> Result<(), DavError> {
    let Some(header) = &call.if_header else {
        return Ok(());
    };
    let host = call.header("host");
    let pairs = header.token_checks(subjects, host);
    let live = if pairs.is_empty() {
        HashSet::new()
    } else {
        live_tokens(call, pairs).await?
    };
    let is_live =
        |token: &str, segments: &[String]| live.contains(&(token.to_owned(), segments.to_vec()));
    if header.holds(subjects, &is_live, host) {
        Ok(())
    } else {
        Err(DavError::precondition_failed(
            "The If header condition failed",
        ))
    }
}

pub(crate) async fn check_if_entry(call: &Call, etag: &str) -> Result<(), DavError> {
    check_if(call, &[Subject::new(&call.route.segments, Some(etag))]).await
}

pub(crate) fn view(lock: &Lock, root_href: String, viewer_id: i64) -> LockView {
    let mut xml = String::new();
    write_active(lock, &root_href, lock.owner_id == viewer_id, &mut xml);
    LockView {
        root_href,
        is_infinite: lock.is_infinite,
        xml,
    }
}

pub(crate) fn root_href(call: &Call, segments: &[String]) -> String {
    encode_path(&call.route.base, segments)
}
