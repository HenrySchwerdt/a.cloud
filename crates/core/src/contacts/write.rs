use base64::Engine;
use base64::engine::general_purpose::STANDARD;

use super::card::{self, base_name, label_of, props};
use super::model::{Address, ContactFields, ContactPatch, LabeledValue};
use crate::calendar::ics::{Node, Prop, escape};
use crate::{Error, Result};

pub const MAX_PHOTO_BYTES: usize = 700_000;
const PHOTO_TYPES: [(&str, &str); 4] = [
    ("image/jpeg", "JPEG"),
    ("image/png", "PNG"),
    ("image/gif", "GIF"),
    ("image/webp", "WEBP"),
];

fn bad(field: &'static str, reason: &str) -> Error {
    Error::invalid(field, reason)
}

fn set_text(node: &mut Node, name: &str, value: &str) {
    if value.is_empty() {
        node.remove(name);
    } else {
        node.replace(Prop::new(name, &[], &escape(value)));
    }
}

fn join_parts(parts: &[&str]) -> String {
    parts
        .iter()
        .map(|part| escape(part))
        .collect::<Vec<_>>()
        .join(";")
}

fn apply_name(node: &mut Node, patch: &ContactPatch) {
    let now = card::fields(node);
    let pick = |wanted: &Option<String>, current: &String| {
        wanted.clone().unwrap_or_else(|| current.clone())
    };
    let family = pick(&patch.family_name, &now.family_name);
    let given = pick(&patch.given_name, &now.given_name);
    let middle = pick(&patch.middle_name, &now.middle_name);
    let prefix = pick(&patch.prefix, &now.prefix);
    let suffix = pick(&patch.suffix, &now.suffix);
    let unchanged = (&family, &given, &middle, &prefix, &suffix)
        == (
            &now.family_name,
            &now.given_name,
            &now.middle_name,
            &now.prefix,
            &now.suffix,
        );
    if unchanged {
        return;
    }
    let value = join_parts(&[&family, &given, &middle, &prefix, &suffix]);
    let existing = props(node, "N").next().cloned();
    let prop = existing.map_or_else(
        || Prop::new("N", &[], &value),
        |prop| prop.with_value(&value),
    );
    node.replace(prop);
}

fn apply_organization(node: &mut Node, value: &str) {
    let existing = props(node, "ORG").next().cloned();
    let mut parts = existing
        .as_ref()
        .map(|prop| card::split_unescaped(&prop.value, ';'))
        .unwrap_or_default();
    if parts.first().map(String::as_str).unwrap_or_default() == value {
        return;
    }
    if parts.is_empty() {
        parts.push(String::new());
    }
    parts[0] = value.to_owned();
    if parts.iter().all(String::is_empty) {
        node.retain_props(|prop| base_name(prop) != "ORG");
        return;
    }
    let text = parts
        .iter()
        .map(|part| escape(part))
        .collect::<Vec<_>>()
        .join(";");
    node.replace(existing.map_or_else(
        || Prop::new("ORG", &[], &text),
        |prop| prop.with_value(&text),
    ));
}

fn labeled_prop(name: &str, entry: &LabeledValue) -> Prop {
    let value = if name == "URL" {
        entry.value.replace(['\r', '\n'], "")
    } else {
        escape(&entry.value)
    };
    let prop = Prop::new(name, &[], &value);
    if entry.label.is_empty() || entry.label == "other" {
        prop
    } else {
        prop.with_param("TYPE", &entry.label.to_lowercase())
    }
}

fn sync_labeled(node: &mut Node, name: &str, wanted: &[LabeledValue]) {
    if card::labeled(node, name) == wanted {
        return;
    }
    let mut remaining: Vec<&LabeledValue> = wanted.iter().collect();
    node.retain_props(|prop| {
        if base_name(prop) != name {
            return true;
        }
        let current = LabeledValue {
            label: label_of(prop),
            value: card::labeled_value(prop),
        };
        remaining
            .iter()
            .position(|entry| **entry == current)
            .map(|index| remaining.remove(index))
            .is_some()
    });
    for entry in remaining {
        node.push(labeled_prop(name, entry));
    }
}

fn address_prop(entry: &Address) -> Prop {
    let value = format!(
        ";;{}",
        join_parts(&[
            &entry.street,
            &entry.locality,
            &entry.region,
            &entry.postal_code,
            &entry.country
        ])
    );
    let prop = Prop::new("ADR", &[], &value);
    if entry.label.is_empty() || entry.label == "other" {
        prop
    } else {
        prop.with_param("TYPE", &entry.label.to_lowercase())
    }
}

fn sync_addresses(node: &mut Node, wanted: &[Address]) {
    if card::addresses(node) == wanted {
        return;
    }
    let mut remaining: Vec<&Address> = wanted.iter().collect();
    node.retain_props(|prop| {
        if base_name(prop) != "ADR" {
            return true;
        }
        let current = card::address_of(prop);
        remaining
            .iter()
            .position(|entry| **entry == current)
            .map(|index| remaining.remove(index))
            .is_some()
    });
    for entry in remaining {
        node.push(address_prop(entry));
    }
}

fn apply_labels(node: &mut Node, wanted: &[String]) {
    if card::labels(node) == wanted {
        return;
    }
    node.retain_props(|prop| base_name(prop) != "CATEGORIES");
    if !wanted.is_empty() {
        let value = wanted
            .iter()
            .map(|label| escape(label))
            .collect::<Vec<_>>()
            .join(",");
        node.push(Prop::new("CATEGORIES", &[], &value));
    }
}

fn apply_birthday(node: &mut Node, wanted: &Option<String>) -> Result<()> {
    match wanted {
        None => node.retain_props(|prop| base_name(prop) != "BDAY"),
        Some(day) => {
            chrono::NaiveDate::parse_from_str(day, "%Y-%m-%d")
                .map_err(|_| bad("birthday", "use YYYY-MM-DD"))?;
            if card::fields(node).birthday.as_deref() != Some(day) {
                node.retain_props(|prop| base_name(prop) != "BDAY");
                node.push(Prop::new("BDAY", &[], day));
            }
        }
    }
    Ok(())
}

pub fn decode_photo(data_url: &str) -> Result<(String, Vec<u8>)> {
    let rest = data_url
        .strip_prefix("data:")
        .ok_or_else(|| bad("photo", "send a data URL"))?;
    let (head, data) = rest
        .split_once(',')
        .ok_or_else(|| bad("photo", "send a data URL"))?;
    let media = head
        .strip_suffix(";base64")
        .ok_or_else(|| bad("photo", "send base64 data"))?;
    if !PHOTO_TYPES.iter().any(|(known, _)| *known == media) {
        return Err(bad("photo", "use JPEG, PNG, GIF or WebP"));
    }
    let bytes = STANDARD
        .decode(data.trim())
        .map_err(|_| bad("photo", "the image data is invalid"))?;
    if bytes.len() > MAX_PHOTO_BYTES {
        return Err(bad("photo", "the image is too large"));
    }
    Ok((media.to_owned(), bytes))
}

fn apply_photo(node: &mut Node, wanted: &Option<String>) -> Result<()> {
    let Some(url) = wanted else {
        node.retain_props(|prop| base_name(prop) != "PHOTO");
        return Ok(());
    };
    let (media, bytes) = decode_photo(url)?;
    node.retain_props(|prop| base_name(prop) != "PHOTO");
    let encoded = STANDARD.encode(bytes);
    let is_v4 = node
        .get("VERSION")
        .is_some_and(|prop| prop.value.starts_with('4'));
    if is_v4 {
        node.push(Prop::new(
            "PHOTO",
            &[],
            &format!("data:{media};base64,{encoded}"),
        ));
    } else {
        let kind = PHOTO_TYPES
            .iter()
            .find(|(known, _)| *known == media)
            .map_or("JPEG", |(_, code)| code);
        node.push(Prop::new(
            "PHOTO",
            &[("ENCODING", "b"), ("TYPE", kind)],
            &encoded,
        ));
    }
    Ok(())
}

fn compose_name(fields: &ContactFields) -> String {
    [
        &fields.prefix,
        &fields.given_name,
        &fields.middle_name,
        &fields.family_name,
        &fields.suffix,
    ]
    .iter()
    .filter(|part| !part.is_empty())
    .map(|part| part.as_str())
    .collect::<Vec<_>>()
    .join(" ")
}

pub fn apply(node: &mut Node, patch: &ContactPatch, stamp: &str) -> Result<()> {
    apply_name(node, patch);
    if let Some(name) = &patch.full_name {
        if name.trim().is_empty() {
            return Err(bad("fullName", "a contact needs a name"));
        }
        node.replace(Prop::new("FN", &[], &escape(name)));
    }
    if let Some(value) = &patch.nickname {
        set_text(node, "NICKNAME", value);
    }
    if let Some(value) = &patch.organization {
        apply_organization(node, value);
    }
    if let Some(value) = &patch.job_title {
        set_text(node, "TITLE", value);
    }
    if let Some(value) = &patch.notes {
        set_text(node, "NOTE", value);
    }
    if let Some(list) = &patch.emails {
        sync_labeled(node, "EMAIL", list);
    }
    if let Some(list) = &patch.phones {
        sync_labeled(node, "TEL", list);
    }
    if let Some(list) = &patch.urls {
        sync_labeled(node, "URL", list);
    }
    if let Some(list) = &patch.addresses {
        sync_addresses(node, list);
    }
    if let Some(list) = &patch.labels {
        apply_labels(node, list);
    }
    if let Some(day) = &patch.birthday {
        apply_birthday(node, day)?;
    }
    if let Some(photo) = &patch.photo {
        apply_photo(node, photo)?;
    }
    node.replace(Prop::new("REV", &[], stamp));
    Ok(())
}

pub fn full_patch(fields: &ContactFields) -> ContactPatch {
    ContactPatch {
        full_name: Some(if fields.full_name.trim().is_empty() {
            compose_name(fields)
        } else {
            fields.full_name.clone()
        }),
        prefix: Some(fields.prefix.clone()),
        given_name: Some(fields.given_name.clone()),
        middle_name: Some(fields.middle_name.clone()),
        family_name: Some(fields.family_name.clone()),
        suffix: Some(fields.suffix.clone()),
        nickname: Some(fields.nickname.clone()),
        organization: Some(fields.organization.clone()),
        job_title: Some(fields.job_title.clone()),
        emails: Some(fields.emails.clone()),
        phones: Some(fields.phones.clone()),
        addresses: Some(fields.addresses.clone()),
        urls: Some(fields.urls.clone()),
        birthday: Some(fields.birthday.clone()),
        notes: Some(fields.notes.clone()),
        labels: Some(fields.labels.clone()),
        photo: None,
    }
}

pub fn new_card(uid: &str, fields: &ContactFields, stamp: &str) -> Result<Node> {
    let mut node = Node::new("VCARD");
    node.push(Prop::new("VERSION", &[], "4.0"));
    node.push(Prop::new("UID", &[], &escape(uid)));
    node.push(Prop::new("FN", &[], "x"));
    let patch = full_patch(fields);
    if patch
        .full_name
        .as_deref()
        .is_none_or(|name| name.trim().is_empty())
    {
        return Err(bad("fullName", "a contact needs a name"));
    }
    apply(&mut node, &patch, stamp)?;
    Ok(node)
}
