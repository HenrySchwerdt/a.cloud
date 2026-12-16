use super::rows::*;
use crate::props::Known;
use crate::render::{Ctx, Resource};
use acloud_core::collections::{Collection, Head, Kind, Object};

fn collection(kind: &str) -> Collection {
    Collection {
        id: 1,
        owner_id: 1,
        kind: kind.to_owned(),
        uri: "work & play".to_owned(),
        display_name: "Work <1>".to_owned(),
        description: String::new(),
        color: "#aabbcc".to_owned(),
        timezone: String::new(),
        components: vec!["VEVENT".to_owned()],
        sync_seq: 7,
        changes_floor: 0,
        is_default: false,
        created_at: 0,
    }
}

fn render<R: Resource>(row: &R, prop: Known) -> Option<String> {
    let mut out = String::new();
    row.write_prop(prop, &Ctx::new("oc", None), &mut out)
        .then_some(out)
}

#[test]
fn calendar_collections_describe_themselves_the_way_clients_expect() {
    let found = collection("calendar");
    let row = CollectionRow {
        collection: &found,
        kind: Kind::Calendar,
        base: "/b/",
        principal_href: "/p/",
        shared: None,
        invited: &[],
    };
    assert_eq!(
        render(&row, Known::ResourceType).unwrap(),
        "<d:resourcetype><d:collection/><cal:calendar/></d:resourcetype>"
    );
    assert_eq!(
        render(&row, Known::GetCtag).unwrap(),
        "<cs:getctag>http://sabre.io/ns/sync/7</cs:getctag>"
    );
    assert_eq!(
        render(&row, Known::DisplayName).unwrap(),
        "<d:displayname>Work &lt;1&gt;</d:displayname>"
    );
    assert!(
        render(&row, Known::SupportedComponents)
            .unwrap()
            .contains("<cal:comp name=\"VEVENT\"/>")
    );
    assert_eq!(
        render(&row, Known::CalendarColor).unwrap(),
        "<ic:calendar-color>#aabbcc</ic:calendar-color>"
    );
    assert!(
        render(&row, Known::CalendarDescription).is_none(),
        "an empty description is not reported"
    );
    assert!(
        render(&row, Known::SupportedReportSet)
            .unwrap()
            .contains("cal:calendar-query")
    );
    let mut href = String::new();
    row.write_href(&mut href);
    assert_eq!(href, "/b/work%20%26%20play/");
}

#[test]
fn address_books_are_not_calendars() {
    let found = collection("addressbook");
    let row = CollectionRow {
        collection: &found,
        kind: Kind::AddressBook,
        base: "/b/",
        principal_href: "/p/",
        shared: None,
        invited: &[],
    };
    assert!(
        render(&row, Known::ResourceType)
            .unwrap()
            .contains("<card:addressbook/>")
    );
    assert!(render(&row, Known::SupportedComponents).is_none());
    assert!(
        render(&row, Known::SupportedAddressData)
            .unwrap()
            .contains("version=\"4.0\"")
    );
}

#[test]
fn objects_carry_line_breaks_through_xml_and_hide_data_when_not_loaded() {
    let head = Head {
        uri: "a.ics".into(),
        etag: "e".into(),
        size: 3,
        component: "VEVENT".into(),
        class: "PUBLIC".to_owned(),
        modified_at: 0,
    };
    let row = ObjectRow::from_head(&head, "/c/", Kind::Calendar);
    assert!(render(&row, Known::CalendarData).is_none());
    assert_eq!(
        render(&row, Known::ContentType).unwrap(),
        "<d:getcontenttype>text/calendar; charset=utf-8; component=vevent</d:getcontenttype>"
    );
    let object = Object {
        id: 1,
        collection_id: 1,
        uri: "a.ics".into(),
        uid: "u".into(),
        etag: "e".into(),
        data: "A\r\nB & C".into(),
        size: 3,
        component: "VEVENT".into(),
        first_start: None,
        last_end: None,
        is_recurring: false,
        class: "PUBLIC".to_owned(),
        created_at: 0,
        modified_at: 0,
    };
    let full = ObjectRow::from_object(&object, "/c/", Kind::Calendar);
    assert_eq!(
        render(&full, Known::CalendarData).unwrap(),
        "<cal:calendar-data>A&#13;\nB &amp; C</cal:calendar-data>"
    );
}

#[test]
fn sync_tokens_round_trip() {
    assert_eq!(parse_sync_token(&sync_token(12)), Some(12));
    assert_eq!(parse_sync_token(""), Some(0));
    assert_eq!(parse_sync_token("http://other/1"), None);
    assert_eq!(parse_sync_token("http://sabre.io/ns/sync/x"), None);
}
