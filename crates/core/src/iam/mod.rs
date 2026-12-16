mod audit;
pub mod catalogue;
mod choices;
mod evaluate;
mod explain;
mod held;
mod model;
mod rules;
mod store;

use std::sync::{Arc, Mutex, PoisonError};
use std::time::{Duration, Instant};

use sqlx::PgPool;

use crate::identity::Audit;
use crate::{Error, Result};

pub use choices::Choices;
pub use evaluate::{Decision, Source, Step, Verdict};
pub use explain::{Explanation, Holding, Person, WhatCan, WhoCan};
pub use held::Held;
pub use model::{Condition, Effect, Kind, Ladder, Principal, Resource, Rule, RuleFields};

const CACHE_TTL: Duration = Duration::from_secs(2);

struct Cache {
    loaded: Option<Instant>,
    rules: Arc<Vec<Rule>>,
}

#[derive(Clone)]
pub struct Iam {
    pub(crate) db: PgPool,
    audit: Audit,
    cache: Arc<Mutex<Cache>>,
}

impl Iam {
    pub(crate) fn new(db: PgPool, audit: Audit) -> Self {
        Self {
            db,
            audit,
            cache: Arc::new(Mutex::new(Cache {
                loaded: None,
                rules: Arc::new(Vec::new()),
            })),
        }
    }

    pub(crate) async fn rules_snapshot(&self) -> Result<Arc<Vec<Rule>>> {
        if let Some(rules) = self.fresh() {
            return Ok(rules);
        }
        let rules = Arc::new(self.load_rules().await?);
        let mut cache = self.cache.lock().unwrap_or_else(PoisonError::into_inner);
        cache.rules = Arc::clone(&rules);
        cache.loaded = Some(Instant::now());
        Ok(rules)
    }

    fn fresh(&self) -> Option<Arc<Vec<Rule>>> {
        let cache = self.cache.lock().unwrap_or_else(PoisonError::into_inner);
        cache
            .loaded
            .filter(|at| at.elapsed() < CACHE_TTL)
            .map(|_| Arc::clone(&cache.rules))
    }

    pub(crate) fn invalidate(&self) {
        let mut cache = self.cache.lock().unwrap_or_else(PoisonError::into_inner);
        cache.loaded = None;
    }

    pub async fn decide(&self, user: i64, action: &str, resource: Resource) -> Result<Decision> {
        let held = self.held(user, resource).await?;
        self.authorize(user, action, resource, &held).await
    }

    pub(crate) async fn decide_held(
        &self,
        user: i64,
        actions: &[&str],
        resource: Resource,
        held: &Held,
    ) -> Result<Vec<Decision>> {
        let mut decisions = Vec::with_capacity(actions.len());
        for action in actions {
            decisions.push(self.authorize(user, action, resource, held).await?);
        }
        Ok(decisions)
    }

    pub async fn decide_all(
        &self,
        user: i64,
        actions: &[&str],
        resource: Resource,
    ) -> Result<Vec<Decision>> {
        let held = self.held(user, resource).await?;
        let mut decisions = Vec::with_capacity(actions.len());
        for action in actions {
            decisions.push(self.authorize(user, action, resource, &held).await?);
        }
        Ok(decisions)
    }

    pub async fn require(&self, user: i64, action: &str, resource: Resource) -> Result<()> {
        let held = self.held(user, resource).await?;
        self.require_held(user, action, resource, &held).await
    }

    pub(crate) async fn require_held(
        &self,
        user: i64,
        action: &str,
        resource: Resource,
        held: &Held,
    ) -> Result<()> {
        let decision = self.authorize(user, action, resource, held).await?;
        if decision.allowed {
            return Ok(());
        }
        if decision.hidden {
            return Err(Error::NotFound);
        }
        if decision.denying_rule().is_some() {
            self.record_denial(user, action, resource, &decision).await;
        }
        Err(Error::Forbidden)
    }
}
