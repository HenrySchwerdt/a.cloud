use rmcp::model::JsonObject;

use crate::outcome::Refused;

pub struct Args<'a>(pub &'a JsonObject);

impl Args<'_> {
    pub fn int(&self, key: &str) -> Result<i64, Refused> {
        self.opt_int(key)?
            .ok_or_else(|| Refused::Invalid(format!("{key} is required")))
    }

    pub fn opt_int(&self, key: &str) -> Result<Option<i64>, Refused> {
        match self.0.get(key) {
            None | Some(serde_json::Value::Null) => Ok(None),
            Some(value) => value
                .as_i64()
                .map(Some)
                .ok_or_else(|| Refused::Invalid(format!("{key} must be a whole number"))),
        }
    }

    pub fn text(&self, key: &str) -> Result<&str, Refused> {
        self.opt_text(key)?
            .ok_or_else(|| Refused::Invalid(format!("{key} is required")))
    }

    pub fn opt_text(&self, key: &str) -> Result<Option<&str>, Refused> {
        match self.0.get(key) {
            None | Some(serde_json::Value::Null) => Ok(None),
            Some(value) => value
                .as_str()
                .map(Some)
                .ok_or_else(|| Refused::Invalid(format!("{key} must be text"))),
        }
    }

    pub fn flag(&self, key: &str) -> bool {
        self.0
            .get(key)
            .and_then(serde_json::Value::as_bool)
            .unwrap_or(false)
    }
}
