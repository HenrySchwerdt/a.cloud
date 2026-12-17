use std::collections::HashSet;

use super::{NewUser, Users, csv, validate_username};
use crate::passwords::MIN_PASSWORD_LENGTH;
use crate::secret::random_token;
use crate::{Error, Result};

pub const MAX_ROWS: usize = 1000;
const GENERATED_PASSWORD_LENGTH: usize = 20;
const BYTES_PER_GB: i64 = 1_073_741_824;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Problem {
    pub field: &'static str,
    pub code: &'static str,
    pub detail: String,
}

#[derive(Clone, Debug, Default)]
pub struct Row {
    pub line: usize,
    pub username: String,
    pub display_name: String,
    pub email: Option<String>,
    pub password: Option<String>,
    pub groups: Vec<String>,
    pub quota_bytes: Option<i64>,
    pub problems: Vec<Problem>,
}

#[derive(Clone, Debug)]
pub struct Outcome {
    pub row: Row,
    pub created: bool,
    pub generated_password: Option<String>,
}

fn problem(field: &'static str, code: &'static str, detail: impl Into<String>) -> Problem {
    Problem {
        field,
        code,
        detail: detail.into(),
    }
}

fn column(header: &[String], names: &[&str]) -> Option<usize> {
    header.iter().position(|cell| {
        let cell = cell.trim().to_lowercase().replace(['_', ' '], "");
        names.contains(&cell.as_str())
    })
}

pub fn parse(text: &str) -> Result<Vec<Row>> {
    let records = csv::records(text);
    let Some((header, body)) = records.split_first() else {
        return Err(Error::invalid("csv", "the file is empty"));
    };
    let Some(username) = column(header, &["username", "user", "login"]) else {
        return Err(Error::invalid(
            "csv",
            "the first line needs a username column",
        ));
    };
    if body.len() > MAX_ROWS {
        return Err(Error::invalid("csv", "at most 1000 people per import"));
    }
    let name = column(header, &["displayname", "name", "fullname"]);
    let email = column(header, &["email", "mail"]);
    let password = column(header, &["password"]);
    let groups = column(header, &["groups", "group"]);
    let quota = column(header, &["quotagb", "quota"]);
    let cell = |row: &[String], index: Option<usize>| {
        index
            .and_then(|i| row.get(i))
            .map(|value| value.trim().to_owned())
            .unwrap_or_default()
    };
    Ok(body
        .iter()
        .enumerate()
        .map(|(index, row)| {
            let mut parsed = Row {
                line: index + 2,
                username: cell(row, Some(username)),
                display_name: cell(row, name),
                email: Some(cell(row, email)).filter(|value| !value.is_empty()),
                password: Some(cell(row, password)).filter(|value| !value.is_empty()),
                groups: cell(row, groups)
                    .split(['|', ';'])
                    .map(|group| group.trim().to_owned())
                    .filter(|group| !group.is_empty())
                    .collect(),
                ..Row::default()
            };
            let quota_text = cell(row, quota);
            if !quota_text.is_empty() {
                match quota_text.parse::<f64>() {
                    Ok(gb) if gb >= 0.0 && gb.is_finite() => {
                        #[expect(clippy::cast_possible_truncation)]
                        let bytes = (gb * BYTES_PER_GB as f64) as i64;
                        parsed.quota_bytes = Some(bytes);
                    }
                    _ => parsed
                        .problems
                        .push(problem("quota", "invalid_quota", quota_text)),
                }
            }
            parsed
        })
        .collect())
}

fn is_email(value: &str) -> bool {
    value.len() <= 254
        && value.split_once('@').is_some_and(|(local, domain)| {
            !local.is_empty() && domain.contains('.') && !value.contains(' ')
        })
}

impl Users {
    async fn check(&self, rows: &mut [Row]) -> Result<Vec<(String, i64)>> {
        let known: Vec<(String, i64)> = sqlx::query_as("SELECT lower(name), id FROM groups")
            .fetch_all(&self.db)
            .await?;
        let taken: HashSet<String> =
            sqlx::query_scalar::<_, String>("SELECT lower(username) FROM users")
                .fetch_all(&self.db)
                .await?
                .into_iter()
                .collect();
        let mut seen = HashSet::new();
        for row in rows.iter_mut() {
            if validate_username(&row.username).is_err() {
                row.problems.push(problem(
                    "username",
                    "invalid_username",
                    row.username.clone(),
                ));
            } else if taken.contains(&row.username.to_lowercase()) {
                row.problems
                    .push(problem("username", "exists", row.username.clone()));
            } else if !seen.insert(row.username.to_lowercase()) {
                row.problems
                    .push(problem("username", "duplicate", row.username.clone()));
            }
            if row.email.as_deref().is_some_and(|email| !is_email(email)) {
                row.problems.push(problem(
                    "email",
                    "invalid_email",
                    row.email.clone().unwrap_or_default(),
                ));
            }
            if row
                .password
                .as_deref()
                .is_some_and(|p| p.chars().count() < MIN_PASSWORD_LENGTH || p.len() > 72)
            {
                row.problems
                    .push(problem("password", "invalid_password", String::new()));
            }
            for group in &row.groups {
                if !known.iter().any(|(name, _)| *name == group.to_lowercase()) {
                    row.problems
                        .push(problem("groups", "unknown_group", group.clone()));
                }
            }
        }
        Ok(known)
    }

    pub async fn import(
        &self,
        mut rows: Vec<Row>,
        dry_run: bool,
        all_or_nothing: bool,
    ) -> Result<Vec<Outcome>> {
        let known = self.check(&mut rows).await?;
        let blocked = all_or_nothing && rows.iter().any(|row| !row.problems.is_empty());
        let mut outcomes = Vec::with_capacity(rows.len());
        for row in rows {
            let mut outcome = Outcome {
                row,
                created: false,
                generated_password: None,
            };
            if dry_run || blocked || !outcome.row.problems.is_empty() {
                outcomes.push(outcome);
                continue;
            }
            let row = &outcome.row;
            let password = row
                .password
                .clone()
                .unwrap_or_else(|| random_token(GENERATED_PASSWORD_LENGTH));
            let created = self
                .create(NewUser {
                    username: row.username.clone(),
                    display_name: row.display_name.clone(),
                    email: row.email.clone(),
                    password: password.clone(),
                    is_admin: false,
                    quota_bytes: row.quota_bytes,
                })
                .await;
            match created {
                Ok(user) => {
                    let ids: Vec<i64> = row
                        .groups
                        .iter()
                        .filter_map(|group| {
                            known.iter().find(|(name, _)| *name == group.to_lowercase())
                        })
                        .map(|(_, id)| *id)
                        .collect();
                    sqlx::query("INSERT INTO group_members (group_id, user_id) SELECT id, $1 FROM groups WHERE id = ANY($2) ON CONFLICT DO NOTHING")
                        .bind(user.id)
                        .bind(&ids)
                        .execute(&self.db)
                        .await?;
                    outcome.created = true;
                    outcome.generated_password = row.password.is_none().then_some(password);
                }
                Err(Error::Invalid { field, reason }) => outcome
                    .row
                    .problems
                    .push(problem(field, "rejected", reason)),
                Err(error) if error.is_unique_violation() => outcome.row.problems.push(problem(
                    "username",
                    "exists",
                    outcome.row.username.clone(),
                )),
                Err(error) => return Err(error),
            }
            outcomes.push(outcome);
        }
        Ok(outcomes)
    }
}
