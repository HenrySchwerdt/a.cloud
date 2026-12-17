use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;
use std::time::Duration;

use super::model::Hit;
use super::{Kind, Search};
use crate::Result;

pub const RERANK_TOP: usize = 30;
pub const RERANK_BUDGET: Duration = Duration::from_millis(1500);
pub const RERANK_MODEL: &str = "reranker";

pub type Reranking<'a> = Pin<Box<dyn Future<Output = Result<Vec<f32>>> + Send + 'a>>;

pub trait Reranker: Send + Sync {
    fn rerank<'a>(
        &'a self,
        model: &'a str,
        query: &'a str,
        documents: &'a [String],
    ) -> Reranking<'a>;
}

fn document(hit: &Hit) -> String {
    let body = hit
        .snippet
        .as_ref()
        .map_or("", |snippet| snippet.text.as_str());
    format!("{}\n{}\n{}", hit.title, hit.path, body)
}

impl Search {
    pub fn set_reranker(&self, reranker: Arc<dyn Reranker>) {
        let _ = self.reranker.set(reranker);
    }

    pub(super) async fn rerank_hits(&self, query: &str, hits: &mut [Hit]) -> bool {
        let Some(reranker) = self.reranker.get() else {
            return false;
        };
        let Ok(settings) = self.embedding_settings().await else {
            return false;
        };
        if !settings.rerank || query.trim().is_empty() {
            return false;
        }
        let slots: Vec<usize> = hits
            .iter()
            .enumerate()
            .filter(|(_, hit)| hit.kind != Kind::Person && settings.allows_rerank(hit.kind))
            .map(|(slot, _)| slot)
            .take(RERANK_TOP)
            .collect();
        if slots.len() < 2 {
            return false;
        }
        let documents: Vec<String> = slots.iter().map(|slot| document(&hits[*slot])).collect();
        let scored = tokio::time::timeout(
            RERANK_BUDGET,
            reranker.rerank(RERANK_MODEL, query, &documents),
        )
        .await;
        let Ok(Ok(scores)) = scored else {
            return false;
        };
        if scores.len() != slots.len() {
            return false;
        }
        let mut order: Vec<usize> = (0..slots.len()).collect();
        order.sort_by(|a, b| scores[*b].total_cmp(&scores[*a]));
        let picked: Vec<Hit> = order
            .iter()
            .map(|index| hits[slots[*index]].clone())
            .collect();
        for (slot, hit) in slots.iter().zip(picked) {
            hits[*slot] = hit;
        }
        true
    }
}
