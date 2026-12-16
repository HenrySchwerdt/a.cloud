use calcard::icalendar::ICalendar;

use chrono::NaiveDateTime;

use super::checks::{check_patch, check_rules};
use super::ics::{self, Item, Node, Prop};

use super::model::{EventFields, EventPatch, EventView, Occurrence, RecurrenceRule, Scope};

use super::read::view;

use super::scope::{self, Edit};

use super::time::{When, parse_local};

use super::{range, write};

use crate::collections::{Action, Batch, Collection, Collections, Done, Kind, Object, Op};

use crate::files::Condition;

use crate::secret::{random_token, unix_now};

use crate::{Error, Result};

pub const MAX_RANGE_SECONDS: i64 = 427 * 86_400;
pub const MAX_ANSWER_OCCURRENCES: usize = 20_000;

const MAX_ANSWER_EVENTS: usize = 5_000;

#[derive(Clone)]
pub struct Calendars {
    pub(super) collections: Collections,
}

#[derive(Clone, Debug)]
pub struct Range {
    pub events: Vec<EventView>,
    pub occurrences: Vec<Occurrence>,
    pub is_truncated: bool,
}

#[derive(Clone, Debug)]
pub struct Changed {
    pub change_id: String,
    pub changes: Vec<Change>,
}

#[derive(Clone, Debug)]
pub struct Change {
    pub id: String,
    pub after: Option<EventView>,
}

pub struct Update<'a> {
    pub scope: Scope,
    pub recurrence_id: Option<&'a str>,
    pub patch: &'a EventPatch,
    pub rules: Option<&'a [RecurrenceRule]>,
    pub move_to: Option<&'a str>,
    pub expected_sequence: i64,
}

fn now() -> NaiveDateTime {
    chrono::DateTime::from_timestamp(unix_now(), 0)
        .unwrap_or_default()
        .naive_utc()
}

fn with_timezones(root: &mut Node) {
    let Ok(mut calendar) = ICalendar::parse(root.render()) else {
        return;
    };
    if calendar.add_missing_timezones() == 0 {
        return;
    }
    let Ok(parsed) = ics::parse(&calendar.to_string()) else {
        return;
    };
    let known: Vec<String> = root
        .nodes()
        .filter(|node| node.name == "VTIMEZONE")
        .filter_map(|node| node.text("TZID"))
        .collect();
    let index = root
        .items
        .iter()
        .position(|item| matches!(item, Item::Node(node) if node.name == "VEVENT"))
        .unwrap_or(root.items.len());
    let fresh: Vec<Node> = parsed
        .nodes()
        .filter(|node| {
            node.name == "VTIMEZONE" && node.text("TZID").is_some_and(|id| !known.contains(&id))
        })
        .cloned()
        .collect();
    for (offset, node) in fresh.into_iter().enumerate() {
        root.items.insert(index + offset, Item::Node(node));
    }
}

fn finish(mut root: Node) -> String {
    with_timezones(&mut root);
    root.render()
}

fn put_op(calendar: &str, uri: &str, data: String, condition: Condition) -> Op {
    Op {
        calendar: calendar.to_owned(),
        uri: uri.to_owned(),
        action: Action::Put { data, condition },
    }
}

fn change_of(done: &Done) -> Result<Change> {
    match &done.after {
        Some(object) => {
            let event = view(&ics::parse(&object.data)?, &done.calendar)?;
            Ok(Change {
                id: event.id.clone(),
                after: Some(event),
            })
        }
        None => {
            let root = ics::parse(done.before.as_deref().unwrap_or_default())?;
            let event = view(&root, &done.calendar)?;
            Ok(Change {
                id: event.id,
                after: None,
            })
        }
    }
}

fn changed(batch: Batch) -> Result<Changed> {
    let mut changes: Vec<Change> = Vec::new();
    for done in &batch.done {
        let change = change_of(done)?;
        match changes.iter_mut().find(|found| found.id == change.id) {
            Some(existing) => *existing = change,
            None => changes.push(change),
        }
    }
    Ok(Changed {
        change_id: batch.token,
        changes,
    })
}

impl Calendars {
    pub const fn new(collections: Collections) -> Self {
        Self { collections }
    }

    async fn load(&self, user: i64, calendar: &str, uid: &str) -> Result<(Object, Node)> {
        let object = self
            .collections
            .object_by_uid(user, Kind::Calendar, calendar, uid)
            .await?;
        let root = ics::parse(&object.data)?;
        Ok((object, root))
    }

    pub async fn calendars(&self, user: i64) -> Result<Vec<Collection>> {
        self.collections.list(user, Kind::Calendar).await
    }

    pub async fn range(
        &self,
        user: i64,
        from_ms: i64,
        to_ms: i64,
        only: Option<&[String]>,
    ) -> Result<Range> {
        let (from, to) = (from_ms.div_euclid(1000), to_ms.div_euclid(1000));
        if from >= to || to - from > MAX_RANGE_SECONDS {
            return Err(Error::invalid(
                "range",
                "ask for at most 14 months at a time",
            ));
        }
        let all = self.calendars(user).await?;
        let chosen: Vec<&Collection> = all
            .iter()
            .filter(|found| only.is_none_or(|wanted| wanted.contains(&found.uri)))
            .collect();
        let mut answer = Range {
            events: Vec::new(),
            occurrences: Vec::new(),
            is_truncated: false,
        };
        for collection in chosen {
            let rows = self
                .collections
                .in_range(user, &collection.uri, Some("VEVENT"), Some((from, to)))
                .await?;
            answer.is_truncated |=
                i64::try_from(rows.len()).unwrap_or(i64::MAX) >= crate::collections::MAX_QUERY_ROWS;
            for object in rows {
                let room = MAX_ANSWER_OCCURRENCES.saturating_sub(answer.occurrences.len());
                if room == 0 || answer.events.len() >= MAX_ANSWER_EVENTS {
                    answer.is_truncated = true;
                    break;
                }
                let Ok(root) = ics::parse(&object.data) else {
                    continue;
                };
                let Ok(event) = view(&root, &collection.uri) else {
                    continue;
                };
                let found = range::occurrences(
                    &root,
                    &object.data,
                    &event.id,
                    from,
                    to,
                    room.min(MAX_ANSWER_OCCURRENCES),
                )?;
                answer.is_truncated |= found.is_truncated;
                if found.occurrences.is_empty() {
                    continue;
                }
                answer.occurrences.extend(found.occurrences);
                answer.events.push(event);
            }
        }
        Ok(answer)
    }

    pub async fn event(&self, user: i64, calendar: &str, uid: &str) -> Result<EventView> {
        let (_, root) = self.load(user, calendar, uid).await?;
        view(&root, calendar)
    }

    pub async fn create(
        &self,
        user: i64,
        calendar: &str,
        fields: &EventFields,
        rules: &[RecurrenceRule],
    ) -> Result<Changed> {
        let patch = write::full_patch(fields);
        check_patch(&patch)?;
        check_rules(rules)?;
        let uid = random_token(32).to_lowercase();
        let start = When::build(
            parse_local(&fields.start)?,
            fields.time_zone.as_deref(),
            fields.show_without_time,
        );
        let mut event = Node::new("VEVENT");
        event.push(Prop::new("UID", &[], &uid));
        event.push(Prop::new("SEQUENCE", &[], "0"));
        event.push(start.prop("DTSTART"));
        write::apply(&mut event, &patch)?;
        for rule in rules {
            event.push(Prop::new(
                "RRULE",
                &[],
                &super::rrule::format(rule, &start)?,
            ));
        }
        scope::stamp(&mut event, now());
        let mut root = Node::new("VCALENDAR");
        root.push(Prop::new("VERSION", &[], "2.0"));
        root.push(Prop::new("PRODID", &[], "-//a.cloud//Calendar//EN"));
        root.items.push(Item::Node(event));
        let op = put_op(
            calendar,
            &format!("{uid}.ics"),
            finish(root),
            Condition::MustNotExist,
        );
        self.commit(user, &[op]).await
    }

    async fn commit(&self, user: i64, ops: &[Op]) -> Result<Changed> {
        changed(self.collections.apply(user, ops).await?)
    }

    pub async fn undo(&self, user: i64, token: &str) -> Result<Changed> {
        changed(self.collections.undo(user, token).await?)
    }

    pub async fn update(
        &self,
        user: i64,
        calendar: &str,
        uid: &str,
        change: Update<'_>,
    ) -> Result<Changed> {
        check_patch(change.patch)?;
        check_rules(change.rules.unwrap_or_default())?;
        let (object, root) = self.load(user, calendar, uid).await?;
        if view(&root, calendar)?.sequence != change.expected_sequence {
            return Err(Error::Changed);
        }
        let new_uid = random_token(32).to_lowercase();
        let edit = Edit {
            scope: change.scope,
            recurrence_id: change.recurrence_id,
            patch: change.patch,
            rules: change.rules,
        };
        let outcome = scope::apply(root, &edit, &new_uid, now())?;
        let target = change.move_to.unwrap_or(calendar);
        let mut ops = Vec::new();
        let Some(head) = outcome.head else {
            return Err(Error::NotFound);
        };
        if target == calendar {
            ops.push(put_op(
                calendar,
                &object.uri,
                finish(head),
                Condition::EtagIs(object.etag),
            ));
        } else {
            ops.push(Op {
                calendar: calendar.to_owned(),
                uri: object.uri.clone(),
                action: Action::Remove {
                    if_match: Some(object.etag),
                },
            });
            ops.push(put_op(
                target,
                &object.uri,
                finish(head),
                Condition::MustNotExist,
            ));
        }
        if let Some(tail) = outcome.tail {
            ops.push(put_op(
                target,
                &format!("{new_uid}.ics"),
                finish(tail),
                Condition::MustNotExist,
            ));
        }
        self.commit(user, &ops).await
    }

    pub async fn delete(
        &self,
        user: i64,
        calendar: &str,
        uid: &str,
        scope: Scope,
        recurrence_id: Option<&str>,
        expected: Option<i64>,
    ) -> Result<Changed> {
        let (object, root) = self.load(user, calendar, uid).await?;
        if expected.is_some_and(|sequence| {
            sequence != view(&root, calendar).map_or(-1, |found| found.sequence)
        }) {
            return Err(Error::Changed);
        }
        let op = match scope::remove(root, scope, recurrence_id, now())? {
            Some(head) => put_op(
                calendar,
                &object.uri,
                finish(head),
                Condition::EtagIs(object.etag),
            ),
            None => Op {
                calendar: calendar.to_owned(),
                uri: object.uri,
                action: Action::Remove {
                    if_match: Some(object.etag),
                },
            },
        };
        self.commit(user, &[op]).await
    }
}
