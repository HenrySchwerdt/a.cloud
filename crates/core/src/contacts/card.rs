use base64::Engine;
use base64::engine::general_purpose::STANDARD;

use std::collections::BTreeMap;

use super::model::{Address, ContactFields, ContactSummary, ContactView, LabeledValue};
use crate::calendar::ics::{Node, Prop, unescape};

pub const FAVORITES_LABEL: &str = "starred";
pub const DATE_PROPS: [&str; 2] = ["X-ABDATE", "ANNIVERSARY"];
pub const CUSTOM_PROP: &str = "X-ACLOUD-FIELD";
const LABEL_PROP: &str = "X-ABLABEL";
const WRAP_START: &str = "_$!<";
const WRAP_END: &str = ">!$_";

pub type Groups = BTreeMap<String, String>;

const NEUTRAL_TYPES: [&str; 6] = ["pref", "internet", "voice", "text", "uri", "x-pref"];

pub fn base_name(prop: &Prop) -> &str {
    prop.name.rsplit('.').next().unwrap_or(&prop.name)
}

pub fn props<'a>(node: &'a Node, name: &'a str) -> impl Iterator<Item = &'a Prop> {
    node.props().filter(move |prop| base_name(prop) == name)
}

pub fn split_unescaped(value: &str, separator: char) -> Vec<String> {
    let mut parts = vec![String::new()];
    let mut escaped = false;
    for character in value.chars() {
        if escaped {
            if let Some(last) = parts.last_mut() {
                last.push('\\');
                last.push(character);
            }
            escaped = false;
        } else if character == '\\' {
            escaped = true;
        } else if character == separator {
            parts.push(String::new());
        } else if let Some(last) = parts.last_mut() {
            last.push(character);
        }
    }
    parts.into_iter().map(|part| unescape(&part)).collect()
}

fn types_of(prop: &Prop) -> Vec<String> {
    prop.params
        .iter()
        .filter(|(key, _)| key == "TYPE")
        .flat_map(|(_, value)| {
            value
                .trim_matches('"')
                .split(',')
                .map(|part| part.trim().to_lowercase())
                .collect::<Vec<_>>()
        })
        .collect()
}

pub fn group_of(prop: &Prop) -> Option<String> {
    prop.name
        .rsplit_once('.')
        .map(|(group, _)| group.to_ascii_lowercase())
}

pub fn display_label(raw: &str) -> String {
    raw.strip_prefix(WRAP_START)
        .and_then(|rest| rest.strip_suffix(WRAP_END))
        .map_or_else(|| raw.to_owned(), str::to_lowercase)
}

pub fn group_labels(node: &Node) -> Groups {
    props(node, LABEL_PROP)
        .filter_map(|prop| {
            let group = group_of(prop)?;
            Some((group, display_label(&unescape(&prop.value))))
        })
        .collect()
}

pub fn label_in(prop: &Prop, groups: &Groups) -> String {
    types_of(prop)
        .into_iter()
        .find(|kind| !kind.is_empty() && !NEUTRAL_TYPES.contains(&kind.as_str()))
        .or_else(|| group_of(prop).and_then(|group| groups.get(&group).cloned()))
        .unwrap_or_else(|| "other".to_owned())
}

fn plain(value: &str) -> String {
    let text = unescape(value);
    text.strip_prefix("tel:")
        .or_else(|| text.strip_prefix("mailto:"))
        .unwrap_or(&text)
        .to_owned()
}

pub fn labeled_value(prop: &Prop) -> String {
    plain(&prop.value)
}

pub fn labeled(node: &Node, name: &str) -> Vec<LabeledValue> {
    let groups = group_labels(node);
    props(node, name)
        .map(|prop| LabeledValue {
            label: label_in(prop, &groups),
            value: labeled_value(prop),
        })
        .collect()
}

pub fn address_of(prop: &Prop, groups: &Groups) -> Address {
    let parts = split_unescaped(&prop.value, ';');
    let at = |index: usize| parts.get(index).cloned().unwrap_or_default();
    Address {
        label: label_in(prop, groups),
        street: at(2),
        locality: at(3),
        region: at(4),
        postal_code: at(5),
        country: at(6),
    }
}

pub fn addresses(node: &Node) -> Vec<Address> {
    let groups = group_labels(node);
    props(node, "ADR")
        .map(|prop| address_of(prop, &groups))
        .collect()
}

fn categories(node: &Node) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    for prop in props(node, "CATEGORIES") {
        for label in split_unescaped(&prop.value, ',') {
            let label = label.trim().to_owned();
            if !label.is_empty() && !found.contains(&label) {
                found.push(label);
            }
        }
    }
    found
}

fn is_star(label: &str) -> bool {
    label.eq_ignore_ascii_case(FAVORITES_LABEL)
}

pub fn labels(node: &Node) -> Vec<String> {
    let mut found = categories(node);
    found.retain(|label| !is_star(label));
    found
}

pub fn is_favorite(node: &Node) -> bool {
    categories(node).iter().any(|label| is_star(label))
}

pub fn dates(node: &Node) -> Vec<LabeledValue> {
    let groups = group_labels(node);
    node.props()
        .filter(|prop| DATE_PROPS.contains(&base_name(prop)))
        .map(|prop| LabeledValue {
            label: if base_name(prop) == "ANNIVERSARY" {
                "anniversary".to_owned()
            } else {
                label_in(prop, &groups)
            },
            value: day_of(prop.value.trim()),
        })
        .collect()
}

pub fn custom(node: &Node) -> Vec<LabeledValue> {
    let groups = group_labels(node);
    props(node, CUSTOM_PROP)
        .map(|prop| LabeledValue {
            label: label_in(prop, &groups),
            value: unescape(&prop.value),
        })
        .collect()
}

pub fn day_of(value: &str) -> String {
    let digits: String = value.chars().filter(char::is_ascii_digit).collect();
    if value.len() == 8 && digits.len() == 8 {
        return format!("{}-{}-{}", &digits[..4], &digits[4..6], &digits[6..8]);
    }
    value
        .get(..10)
        .filter(|head| head.as_bytes().get(4) == Some(&b'-'))
        .map_or_else(|| value.to_owned(), str::to_owned)
}

fn birthday(node: &Node) -> Option<String> {
    Some(day_of(props(node, "BDAY").next()?.value.trim()))
}

fn first_text(node: &Node, name: &str) -> String {
    props(node, name)
        .next()
        .map(|prop| unescape(&prop.value))
        .unwrap_or_default()
}

pub fn fields(node: &Node) -> ContactFields {
    let name = props(node, "N")
        .next()
        .map(|prop| split_unescaped(&prop.value, ';'))
        .unwrap_or_default();
    let part = |index: usize| name.get(index).cloned().unwrap_or_default();
    let organization = props(node, "ORG")
        .next()
        .map(|prop| split_unescaped(&prop.value, ';').remove(0))
        .unwrap_or_default();
    ContactFields {
        full_name: first_text(node, "FN"),
        family_name: part(0),
        given_name: part(1),
        middle_name: part(2),
        prefix: part(3),
        suffix: part(4),
        nickname: first_text(node, "NICKNAME"),
        organization,
        job_title: first_text(node, "TITLE"),
        emails: labeled(node, "EMAIL"),
        phones: labeled(node, "TEL"),
        addresses: addresses(node),
        urls: labeled(node, "URL"),
        birthday: birthday(node),
        notes: first_text(node, "NOTE"),
        labels: labels(node),
        dates: dates(node),
        custom: custom(node),
        is_favorite: is_favorite(node),
    }
}

pub fn photo(node: &Node) -> Option<(String, Vec<u8>)> {
    let prop = props(node, "PHOTO").next()?;
    if let Some(rest) = prop.value.strip_prefix("data:") {
        let (head, data) = rest.split_once(',')?;
        let media = head.split(';').next().unwrap_or("image/jpeg").to_owned();
        return Some((media, STANDARD.decode(data.trim()).ok()?));
    }
    let is_binary = prop
        .param("ENCODING")
        .is_some_and(|value| matches!(value.to_ascii_lowercase().as_str(), "b" | "base64"));
    if !is_binary {
        return None;
    }
    let media = prop
        .param("TYPE")
        .map(|kind| format!("image/{}", kind.to_lowercase().replace("jpg", "jpeg")))
        .or_else(|| prop.param("MEDIATYPE").map(str::to_owned))
        .unwrap_or_else(|| "image/jpeg".to_owned());
    let clean: String = prop.value.chars().filter(|c| !c.is_whitespace()).collect();
    Some((media, STANDARD.decode(clean).ok()?))
}

pub fn has_photo(node: &Node) -> bool {
    props(node, "PHOTO")
        .next()
        .is_some_and(|prop| prop.value.starts_with("data:") || prop.param("ENCODING").is_some())
}

pub fn updated(node: &Node) -> String {
    first_text(node, "REV")
}

pub fn view(node: &Node, book: &str, etag: &str) -> ContactView {
    let uid = first_text(node, "UID");
    ContactView {
        fields: fields(node),
        id: format!("{book}/{uid}"),
        uid,
        address_book_id: book.to_owned(),
        etag: etag.to_owned(),
        has_photo: has_photo(node),
        updated: updated(node),
    }
}

pub fn summary(node: &Node, book: &str, etag: &str) -> ContactSummary {
    let all = fields(node);
    let uid = first_text(node, "UID");
    ContactSummary {
        id: format!("{book}/{uid}"),
        uid,
        address_book_id: book.to_owned(),
        etag: etag.to_owned(),
        full_name: all.full_name,
        organization: all.organization,
        email: all.emails.first().map(|entry| entry.value.clone()),
        phone: all.phones.first().map(|entry| entry.value.clone()),
        labels: all.labels,
        is_favorite: all.is_favorite,
        has_photo: has_photo(node),
    }
}
