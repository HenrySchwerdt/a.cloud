use std::future::Future;
use std::pin::Pin;

use acloud_core::mail::Query;
use bytes::Bytes;

use super::command::SearchKey;
use super::connection::Connection;
use super::fetch_render::parser;
use super::response::Reply;
use super::view::Selected;

const SCAN_LIMIT: usize = 5000;
const SCAN_BATCH: usize = 64;
const DAY: i64 = 86_400;

pub type Uids = Vec<i64>;
type Eval<'a> = Pin<Box<dyn Future<Output = Result<Uids, Reply>> + Send + 'a>>;

pub fn intersect(a: &[i64], b: &[i64]) -> Uids {
    a.iter()
        .copied()
        .filter(|uid| b.binary_search(uid).is_ok())
        .collect()
}

pub fn subtract(a: &[i64], b: &[i64]) -> Uids {
    a.iter()
        .copied()
        .filter(|uid| b.binary_search(uid).is_err())
        .collect()
}

pub fn union(a: &[i64], b: &[i64]) -> Uids {
    let mut merged: Uids = a.iter().chain(b.iter()).copied().collect();
    merged.sort_unstable();
    merged.dedup();
    merged
}

fn simple_query(key: &SearchKey) -> Option<Query> {
    let mut query = Query::default();
    match key {
        SearchKey::Flag(name, on) => match *name {
            "answered" => query.answered = Some(*on),
            "deleted" => query.deleted = Some(*on),
            "draft" => query.draft = Some(*on),
            "flagged" => query.flagged = Some(*on),
            _ => query.seen = Some(*on),
        },
        SearchKey::Keyword(word, true) => query.keyword = Some(word.clone()),
        SearchKey::Keyword(word, false) => query.without_keyword = Some(word.clone()),
        SearchKey::Since(day) => query.received_since = Some(*day),
        SearchKey::Before(day) => query.received_before = Some(*day),
        SearchKey::On(day) => {
            query.received_since = Some(*day);
            query.received_before = Some(day + DAY);
        }
        SearchKey::SentSince(day) => query.sent_since = Some(*day),
        SearchKey::SentBefore(day) => query.sent_before = Some(*day),
        SearchKey::SentOn(day) => {
            query.sent_since = Some(*day);
            query.sent_before = Some(day + DAY);
        }
        SearchKey::Larger(n) => query.larger = Some(i64::try_from(*n).unwrap_or(i64::MAX)),
        SearchKey::Smaller(n) => query.smaller = Some(i64::try_from(*n).unwrap_or(i64::MAX)),
        SearchKey::ModSeq(n) => {
            query.modseq_above = Some(i64::try_from(*n).unwrap_or(i64::MAX) - 1)
        }
        SearchKey::Header(name, value) => match name.as_str() {
            "from" => query.from = Some(value.clone()),
            "to" => query.to = Some(value.clone()),
            "cc" => query.cc = Some(value.clone()),
            "subject" => query.subject = Some(value.clone()),
            _ => return None,
        },
        _ => return None,
    }
    Some(query)
}

fn contains_ci(haystack: &str, needle: &str) -> bool {
    haystack.to_lowercase().contains(&needle.to_lowercase())
}

fn scan_predicate(key: &SearchKey, raw: &[u8]) -> bool {
    let message = parser().parse(raw).unwrap_or_default();
    match key {
        SearchKey::Header(name, value) => {
            message.root().headers().all(name.as_str()).any(|header| {
                let text = String::from_utf8_lossy(header.raw_value());
                value.is_empty() || contains_ci(&text, value)
            })
        }
        SearchKey::Body(value) => message
            .text_bodies()
            .chain(message.html_bodies())
            .any(|body| contains_ci(&body, value)),
        SearchKey::Text(value) => {
            contains_ci(&String::from_utf8_lossy(raw), value)
                || message.text_bodies().any(|body| contains_ci(&body, value))
        }
        _ => false,
    }
}

impl Connection {
    pub fn eval<'a>(&'a self, key: &'a SearchKey, selected: &'a Selected) -> Eval<'a> {
        Box::pin(async move {
            match key {
                SearchKey::All | SearchKey::Old => Ok(selected.uids.clone()),
                SearchKey::New | SearchKey::Recent => Ok(Vec::new()),
                SearchKey::Uid(set) => {
                    let found = selected.resolve_uid(set, usize::MAX).unwrap_or_default();
                    Ok(found.into_iter().map(|(_, uid)| uid).collect())
                }
                SearchKey::Seq(set) => {
                    let found = selected.resolve_seq(set, usize::MAX).unwrap_or_default();
                    Ok(found.into_iter().map(|(_, uid)| uid).collect())
                }
                SearchKey::Not(inner) => {
                    let inside = self.eval(inner, selected).await?;
                    Ok(subtract(&selected.uids, &inside))
                }
                SearchKey::Or(left, right) => {
                    let (a, b) = (
                        self.eval(left, selected).await?,
                        self.eval(right, selected).await?,
                    );
                    Ok(union(&a, &b))
                }
                SearchKey::And(keys) => {
                    let mut current = selected.uids.clone();
                    for inner in keys {
                        let found = self.eval(inner, selected).await?;
                        current = intersect(&current, &found);
                    }
                    Ok(current)
                }
                SearchKey::Header(..) | SearchKey::Body(_) | SearchKey::Text(_)
                    if simple_query(key).is_none() =>
                {
                    self.scan(key, selected).await
                }
                other => self.leaf(other, selected).await,
            }
        })
    }

    async fn leaf(&self, key: &SearchKey, selected: &Selected) -> Result<Uids, Reply> {
        let Some(query) = simple_query(key) else {
            return self.scan(key, selected).await;
        };
        let found = self
            .ctx
            .cloud
            .mail
            .search_uids(self.uid(), selected.mailbox.id, &query)
            .await
            .map_err(|error| super::errors::core_reply(&error))?;
        Ok(intersect(&found, &selected.uids))
    }

    async fn scan(&self, key: &SearchKey, selected: &Selected) -> Result<Uids, Reply> {
        if selected.uids.len() > SCAN_LIMIT {
            return Err(Reply::no_code(
                "LIMIT",
                "this search is too expensive for a mailbox of this size",
            ));
        }
        let mut found = Vec::new();
        for batch in selected.uids.chunks(SCAN_BATCH) {
            let rows = self
                .ctx
                .cloud
                .mail
                .fetch(self.uid(), selected.mailbox.id, batch)
                .await
                .map_err(|error| super::errors::core_reply(&error))?;
            for row in rows {
                let raw: Bytes = self.ctx.cloud.mail.raw(&row.blob).await.unwrap_or_default();
                let owned_key = key.clone();
                let hit = tokio::task::spawn_blocking(move || scan_predicate(&owned_key, &raw))
                    .await
                    .unwrap_or(false);
                if hit {
                    found.push(row.uid);
                }
            }
        }
        Ok(found)
    }
}
