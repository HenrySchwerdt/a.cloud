use std::path::Path;

use acloud_core::search::Extractor;
use acloud_core::search::extract::Extraction;
use acloud_extract::{Kind, extract_in_child};

pub struct Extract;

impl Extractor for Extract {
    fn extract<'a>(&'a self, path: &'a Path, name: &'a str, mime: &'a str) -> Extraction<'a> {
        Box::pin(async move {
            let Some(kind) = Kind::of(name, mime) else {
                return Ok(None);
            };
            match extract_in_child(kind, path).await {
                Ok(text) => Ok(Some(text)),
                Err(error) => {
                    tracing::warn!(%error, name, "text could not be extracted for the search index");
                    Ok(None)
                }
            }
        })
    }
}
