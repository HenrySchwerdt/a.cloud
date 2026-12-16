use chrono::{DateTime, Datelike, Duration, NaiveDate};
use serde::Serialize;

use super::Kind;

const DAY: i64 = 86_400;
const MAX_TOKENS: usize = 40;
const MAX_VALUES: usize = 8;

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Chip {
    pub operator: String,
    pub value: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Parsed {
    pub text: String,
    pub people: Vec<String>,
    pub kinds: Vec<Kind>,
    pub after: Option<i64>,
    pub before: Option<i64>,
    pub within: Option<String>,
    pub chips: Vec<Chip>,
}

impl Parsed {
    pub fn words_and_phrases(&self) -> String {
        self.text.clone()
    }

    pub fn words(&self) -> String {
        self.text
            .split_whitespace()
            .filter(|word| !word.starts_with('-') && !word.starts_with('"'))
            .collect::<Vec<_>>()
            .join(" ")
    }
}

fn tokens(input: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut current = String::new();
    let mut quoted = false;
    for c in input.chars() {
        match c {
            '"' => {
                quoted = !quoted;
                current.push(c);
            }
            c if c.is_whitespace() && !quoted => {
                if !current.is_empty() {
                    out.push(std::mem::take(&mut current));
                }
            }
            c => current.push(c),
        }
    }
    if !current.is_empty() {
        out.push(current);
    }
    out.truncate(MAX_TOKENS);
    out
}

fn day_start(timestamp: i64) -> i64 {
    timestamp - timestamp.rem_euclid(DAY)
}

fn midnight(date: NaiveDate) -> i64 {
    date.and_hms_opt(0, 0, 0)
        .map_or(0, |moment| moment.and_utc().timestamp())
}

fn parse_date(value: &str) -> Option<i64> {
    NaiveDate::parse_from_str(value.trim(), "%Y-%m-%d")
        .ok()
        .map(midnight)
}

fn today_of(now: i64) -> NaiveDate {
    DateTime::from_timestamp(now, 0).map_or(NaiveDate::MIN, |moment| moment.date_naive())
}

fn first_of_month(date: NaiveDate, back: u32) -> NaiveDate {
    let mut month = date.with_day(1).unwrap_or(date);
    for _ in 0..back {
        month = (month - Duration::days(1)).with_day(1).unwrap_or(month);
    }
    month
}

fn date_phrase(words: &[String], now: i64) -> Option<(usize, i64, i64, &'static str)> {
    let today = today_of(now);
    let monday = today - Duration::days(i64::from(today.weekday().num_days_from_monday()));
    let lower: Vec<String> = words.iter().take(2).map(|w| w.to_lowercase()).collect();
    let pair = (
        lower.first().map(String::as_str),
        lower.get(1).map(String::as_str),
    );
    let this_week = (midnight(monday), midnight(monday) + 7 * DAY, "diese Woche");
    let last_week = (midnight(monday) - 7 * DAY, midnight(monday), "letzte Woche");
    let this_month = (
        midnight(first_of_month(today, 0)),
        midnight(first_of_month(today, 0)) + 31 * DAY,
        "dieser Monat",
    );
    let last_month = (
        midnight(first_of_month(today, 1)),
        midnight(first_of_month(today, 0)),
        "letzter Monat",
    );
    let day = (day_start(now), day_start(now) + DAY, "heute");
    let yesterday = (day_start(now) - DAY, day_start(now), "gestern");
    let (used, (from, to, label)) = match pair {
        (Some("heute" | "today"), _) => (1, day),
        (Some("gestern" | "yesterday"), _) => (1, yesterday),
        (Some("diese" | "this"), Some("woche" | "week")) => (2, this_week),
        (Some("letzte" | "last"), Some("woche" | "week")) => (2, last_week),
        (Some("diesen" | "this"), Some("monat" | "month")) => (2, this_month),
        (Some("letzten" | "last"), Some("monat" | "month")) => (2, last_month),
        _ => return None,
    };
    Some((used, from, to, label))
}

fn unquote(value: &str) -> String {
    value.trim_matches('"').trim().to_owned()
}

struct Operator<'a> {
    name: &'a str,
    value: String,
}

fn split(token: &str) -> Option<Operator<'_>> {
    let (name, value) = token.split_once(':')?;
    let value = unquote(value);
    if value.is_empty() || name.is_empty() || token.starts_with('"') || token.starts_with('-') {
        return None;
    }
    Some(Operator { name, value })
}

fn apply(out: &mut Parsed, operator: &Operator<'_>) -> bool {
    let value = &operator.value;
    let day_end = |start: i64| start + DAY;
    match operator.name.to_lowercase().as_str() {
        "von" | "from" | "by" => {
            if out.people.len() < MAX_VALUES {
                out.people.push(value.to_lowercase());
            }
        }
        "typ" | "type" => {
            let kinds: Vec<Kind> = value.split(',').filter_map(Kind::parse).collect();
            if kinds.is_empty() {
                return false;
            }
            out.kinds.extend(kinds);
        }
        "in" => out.within = Some(value.to_lowercase()),
        "vor" | "before" => match parse_date(value) {
            Some(start) => out.before = Some(out.before.map_or(start, |old| old.min(start))),
            None => return false,
        },
        "nach" | "after" => match parse_date(value) {
            Some(start) => {
                let from = day_end(start);
                out.after = Some(out.after.map_or(from, |old| old.max(from)));
            }
            None => return false,
        },
        "am" | "on" => match parse_date(value) {
            Some(start) => {
                out.after = Some(out.after.map_or(start, |old| old.max(start)));
                out.before = Some(
                    out.before
                        .map_or(day_end(start), |old| old.min(day_end(start))),
                );
            }
            None => return false,
        },
        _ => return false,
    }
    out.chips.push(Chip {
        operator: operator.name.to_lowercase(),
        value: value.clone(),
    });
    true
}

pub fn parse(input: &str, now: i64) -> Parsed {
    let words = tokens(input);
    let mut out = Parsed::default();
    let mut plain: Vec<String> = Vec::new();
    let mut index = 0;
    while index < words.len() {
        if let Some((used, from, to, label)) = date_phrase(&words[index..], now) {
            out.after = Some(out.after.map_or(from, |old| old.max(from)));
            out.before = Some(out.before.map_or(to, |old| old.min(to)));
            out.chips.push(Chip {
                operator: "date".to_owned(),
                value: label.to_owned(),
            });
            index += used;
            continue;
        }
        let token = &words[index];
        let consumed = split(token).is_some_and(|operator| apply(&mut out, &operator));
        if !consumed {
            plain.push(token.clone());
        }
        index += 1;
    }
    out.text = plain.join(" ");
    out
}
