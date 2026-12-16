use acloud_core::collections::{Collection, Head, Kind, Object};

use crate::date::http_date;
use crate::path::encode_segment;
use crate::props::Known;
use crate::render::{Ctx, Resource};
use crate::xml::write::{escape_into, int_element, raw_element, text_element};

const SYNC_PREFIX: &str = "http://sabre.io/ns/sync/";
const CALENDAR_REPORTS: [&str; 3] = [
    "cal:calendar-query",
    "cal:calendar-multiget",
    "d:sync-collection",
];
const BOOK_REPORTS: [&str; 3] = [
    "card:addressbook-query",
    "card:addressbook-multiget",
    "d:sync-collection",
];
const PRIVILEGES: [&str; 6] = [
    "read",
    "write",
    "write-properties",
    "write-content",
    "bind",
    "unbind",
];

pub(crate) fn sync_token(seq: i64) -> String {
    format!("{SYNC_PREFIX}{seq}")
}

pub(crate) fn parse_sync_token(token: &str) -> Option<i64> {
    let trimmed = token.trim();
    if trimmed.is_empty() {
        return Some(0);
    }
    trimmed.strip_prefix(SYNC_PREFIX)?.parse().ok()
}

fn push_escaped_cr(out: &mut String, text: &str) {
    let mut escaped = String::with_capacity(text.len() + 16);
    escape_into(&mut escaped, text);
    out.push_str(&escaped.replace('\r', "&#13;"));
}

pub(crate) struct CollectionRow<'a> {
    pub collection: &'a Collection,
    pub kind: Kind,
    pub base: &'a str,
    pub principal_href: &'a str,
}

impl CollectionRow<'_> {
    fn reports(&self, out: &mut String) {
        let list = match self.kind {
            Kind::Calendar => CALENDAR_REPORTS,
            Kind::AddressBook => BOOK_REPORTS,
        };
        out.push_str("<d:supported-report-set>");
        for report in list {
            out.push_str("<d:supported-report><d:report><");
            out.push_str(report);
            out.push_str("/></d:report></d:supported-report>");
        }
        out.push_str("</d:supported-report-set>");
    }

    fn privileges(out: &mut String) {
        out.push_str("<d:current-user-privilege-set>");
        for privilege in PRIVILEGES {
            out.push_str("<d:privilege><d:");
            out.push_str(privilege);
            out.push_str("/></d:privilege>");
        }
        out.push_str("</d:current-user-privilege-set>");
    }

    fn components(&self, out: &mut String) {
        out.push_str("<cal:supported-calendar-component-set>");
        for name in &self.collection.components {
            out.push_str("<cal:comp name=\"");
            escape_into(out, name);
            out.push_str("\"/>");
        }
        out.push_str("</cal:supported-calendar-component-set>");
    }

    fn optional_text(tag: &str, text: &str, out: &mut String) -> bool {
        if text.is_empty() {
            return false;
        }
        text_element(out, tag, text);
        true
    }

    fn calendar_only(&self, prop: Known, out: &mut String) -> bool {
        if self.kind != Kind::Calendar {
            return false;
        }
        match prop {
            Known::SupportedComponents => self.components(out),
            Known::CalendarDescription => {
                return Self::optional_text(
                    "cal:calendar-description",
                    &self.collection.description,
                    out,
                );
            }
            Known::CalendarColor => {
                return Self::optional_text("ic:calendar-color", &self.collection.color, out);
            }
            Known::CalendarTimezone => {
                return Self::optional_text(
                    "cal:calendar-timezone",
                    &self.collection.timezone,
                    out,
                );
            }
            Known::MaxResourceSize => {
                int_element(
                    out,
                    "cal:max-resource-size",
                    i64::try_from(acloud_core::collections::MAX_OBJECT_BYTES).unwrap_or(0),
                );
            }
            _ => return false,
        }
        true
    }
}

impl Resource for CollectionRow<'_> {
    fn write_href(&self, out: &mut String) {
        out.push_str(self.base);
        encode_segment(out, &self.collection.uri);
        out.push('/');
    }

    fn write_prop(&self, prop: Known, _: &Ctx<'_>, out: &mut String) -> bool {
        match prop {
            Known::ResourceType if self.kind == Kind::Calendar => {
                raw_element(out, "d:resourcetype", "<d:collection/><cal:calendar/>");
            }
            Known::ResourceType => raw_element(out, "d:resourcetype", "<d:collection/><card:addressbook/>"),
            Known::DisplayName => text_element(out, "d:displayname", &self.collection.display_name),
            Known::GetCtag => text_element(out, "cs:getctag", &sync_token(self.collection.sync_seq)),
            Known::SyncToken => text_element(out, "d:sync-token", &sync_token(self.collection.sync_seq)),
            Known::SupportedReportSet => self.reports(out),
            Known::CurrentUserPrivilegeSet => Self::privileges(out),
            Known::Owner => {
                out.push_str("<d:owner><d:href>");
                escape_into(out, self.principal_href);
                out.push_str("</d:href></d:owner>");
            }
            Known::AddressbookDescription if self.kind == Kind::AddressBook => {
                return Self::optional_text("card:addressbook-description", &self.collection.description, out);
            }
            Known::SupportedAddressData if self.kind == Kind::AddressBook => out.push_str(
                "<card:supported-address-data><card:address-data-type content-type=\"text/vcard\" version=\"3.0\"/><card:address-data-type content-type=\"text/vcard\" version=\"4.0\"/></card:supported-address-data>",
            ),
            other => return self.calendar_only(other, out),
        }
        true
    }
}

pub(crate) struct ObjectRow<'a> {
    pub uri: &'a str,
    pub etag: &'a str,
    pub size: i32,
    pub component: &'a str,
    pub modified_at: i64,
    pub data: Option<&'a str>,
    pub prefix: &'a str,
    pub kind: Kind,
}

impl<'a> ObjectRow<'a> {
    pub(crate) fn from_head(head: &'a Head, prefix: &'a str, kind: Kind) -> Self {
        Self {
            uri: &head.uri,
            etag: &head.etag,
            size: head.size,
            component: &head.component,
            modified_at: head.modified_at,
            data: None,
            prefix,
            kind,
        }
    }

    pub(crate) fn from_object(object: &'a Object, prefix: &'a str, kind: Kind) -> Self {
        Self {
            uri: &object.uri,
            etag: &object.etag,
            size: object.size,
            component: &object.component,
            modified_at: object.modified_at,
            data: Some(&object.data),
            prefix,
            kind,
        }
    }

    fn content_type(&self) -> String {
        match self.kind {
            Kind::Calendar => format!(
                "text/calendar; charset=utf-8; component={}",
                self.component.to_lowercase()
            ),
            Kind::AddressBook => "text/vcard; charset=utf-8".to_owned(),
        }
    }
}

impl Resource for ObjectRow<'_> {
    fn write_href(&self, out: &mut String) {
        out.push_str(self.prefix);
        encode_segment(out, self.uri);
    }

    fn write_prop(&self, prop: Known, _: &Ctx<'_>, out: &mut String) -> bool {
        match (prop, self.data) {
            (Known::ResourceType, _) => out.push_str("<d:resourcetype/>"),
            (Known::ETag, _) => {
                out.push_str("<d:getetag>\"");
                escape_into(out, self.etag);
                out.push_str("\"</d:getetag>");
            }
            (Known::ContentLength, _) => {
                int_element(out, "d:getcontentlength", i64::from(self.size))
            }
            (Known::ContentType, _) => text_element(out, "d:getcontenttype", &self.content_type()),
            (Known::LastModified, _) => {
                text_element(out, "d:getlastmodified", &http_date(self.modified_at))
            }
            (Known::CalendarData, Some(data)) if self.kind == Kind::Calendar => {
                out.push_str("<cal:calendar-data>");
                push_escaped_cr(out, data);
                out.push_str("</cal:calendar-data>");
            }
            (Known::AddressData, Some(data)) if self.kind == Kind::AddressBook => {
                out.push_str("<card:address-data>");
                push_escaped_cr(out, data);
                out.push_str("</card:address-data>");
            }
            _ => return false,
        }
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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
}
