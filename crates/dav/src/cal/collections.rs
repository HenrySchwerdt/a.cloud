use acloud_core::Error;
use acloud_core::collections::{CollectionPatch, Kind, NewCollection};
use axum::body::Body;
use axum::http::{HeaderValue, StatusCode, header};
use axum::response::Response;

use super::kind_of;
use crate::error::DavError;
use crate::headers::plain;
use crate::props::{Column, Known, NS_CAL, NS_CARD, NS_DAV, Prop};
use crate::state::Call;
use crate::xml::request::{read_xml, refuse};
use crate::xml::tree::Element;
use crate::xml::write::escape_into;

fn assignments(root: Option<&Element>) -> Vec<(Prop, Option<&Element>, bool)> {
    let Some(root) = root else {
        return Vec::new();
    };
    let mut found = Vec::new();
    for action in &root.children {
        let is_set = action.is(NS_DAV, "set");
        if !is_set && !action.is(NS_DAV, "remove") {
            continue;
        }
        let Some(prop) = action.child(NS_DAV, "prop") else {
            continue;
        };
        for child in &prop.children {
            found.push((Prop::from_name(&child.ns, &child.name), Some(child), is_set));
        }
    }
    found
}

fn text_of(element: Option<&Element>, is_set: bool) -> String {
    match (element, is_set) {
        (Some(element), true) => element.text.trim().to_owned(),
        _ => String::new(),
    }
}

fn apply(
    patch: &mut CollectionPatch,
    prop: &Prop,
    element: Option<&Element>,
    is_set: bool,
) -> bool {
    let text = text_of(element, is_set);
    if prop.is(Known::DisplayName) {
        patch.display_name = Some(text);
    } else if prop.is(Known::CalendarDescription) || prop.is(Known::AddressbookDescription) {
        patch.description = Some(text);
    } else if prop.is(Known::CalendarColor) {
        patch.color = Some(text);
    } else if prop.is(Known::CalendarTimezone) {
        patch.timezone = Some(text);
    } else {
        return false;
    }
    true
}

fn components_of(root: Option<&Element>) -> Vec<String> {
    let mut names = Vec::new();
    for (prop, element, _) in assignments(root) {
        if !prop.is(Known::SupportedComponents) {
            continue;
        }
        let comps = element.map(|set| &set.children[..]).unwrap_or_default();
        names.extend(
            comps
                .iter()
                .filter(|comp| comp.is(NS_CAL, "comp"))
                .filter_map(|comp| comp.attr("name"))
                .map(str::to_uppercase),
        );
    }
    names
}

fn declares(root: Option<&Element>, ns: &str, name: &str) -> bool {
    assignments(root).iter().any(|(prop, element, _)| {
        prop.is(Known::ResourceType)
            && element.is_some_and(|resource| resource.child(ns, name).is_some())
    })
}

pub(crate) async fn make(call: Call, body: Body, kind: Kind) -> Result<Response, DavError> {
    let area_kind = kind_of(&call);
    let [uri] = call.route.segments.as_slice() else {
        let error = DavError::method_not_allowed("Collections live directly below the home");
        return Err(refuse(body, error).await);
    };
    if area_kind != kind {
        let error = DavError::method_not_allowed("This kind of collection cannot be created here");
        return Err(refuse(body, error).await);
    }
    let root = read_xml(call.headers(), body).await?;
    let is_mkcol = call.parts.method.as_str() == "MKCOL";
    let declared = match kind {
        Kind::Calendar => declares(root.as_ref(), NS_CAL, "calendar"),
        Kind::AddressBook => declares(root.as_ref(), NS_CARD, "addressbook"),
    };
    if is_mkcol && !declared {
        return Err(DavError::forbidden(
            "Only calendars and address books can be created here",
        ));
    }
    let mut patch = CollectionPatch::default();
    for (prop, element, is_set) in assignments(root.as_ref()) {
        apply(&mut patch, &prop, element, is_set);
    }
    let new = NewCollection {
        uri: uri.clone(),
        display_name: patch.display_name.unwrap_or_default(),
        description: patch.description.unwrap_or_default(),
        color: patch.color.unwrap_or_default(),
        timezone: patch.timezone.unwrap_or_default(),
        components: components_of(root.as_ref()),
    };
    match call
        .cloud()
        .collections
        .create(call.user_id(), kind, new)
        .await
    {
        Ok(_) => Ok(plain(StatusCode::CREATED)),
        Err(Error::AlreadyExists(_)) => Err(DavError::method_not_allowed(
            "The resource you tried to create already exists",
        )),
        Err(error) => Err(error.into()),
    }
}

fn status_block(out: &mut String, props: &[&Prop], status: &str) {
    if props.is_empty() {
        return;
    }
    out.push_str("<d:propstat><d:prop>");
    for prop in props {
        out.push_str(&Column::new(prop).empty);
    }
    out.push_str("</d:prop><d:status>HTTP/1.1 ");
    out.push_str(status);
    out.push_str("</d:status></d:propstat>");
}

fn render(href: &str, accepted: &[&Prop], refused: &[&Prop]) -> String {
    let mut out = String::with_capacity(512);
    out.push_str("<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<d:multistatus xmlns:d=\"DAV:\" xmlns:cal=\"urn:ietf:params:xml:ns:caldav\" xmlns:card=\"urn:ietf:params:xml:ns:carddav\" xmlns:ic=\"http://apple.com/ns/ical/\"><d:response><d:href>");
    escape_into(&mut out, href);
    out.push_str("</d:href>");
    if refused.is_empty() {
        status_block(&mut out, accepted, "200 OK");
    } else {
        status_block(&mut out, accepted, "424 Failed Dependency");
        status_block(&mut out, refused, "403 Forbidden");
    }
    out.push_str("</d:response></d:multistatus>");
    out
}

pub(crate) async fn proppatch(call: Call, body: Body) -> Result<Response, DavError> {
    let [uri] = call.route.segments.as_slice() else {
        let error =
            DavError::forbidden("Only calendars and address books have properties to change");
        return Err(refuse(body, error).await);
    };
    let root = read_xml(call.headers(), body).await?;
    let mut patch = CollectionPatch::default();
    let (mut accepted, mut refused) = (Vec::new(), Vec::new());
    for (prop, element, is_set) in assignments(root.as_ref()) {
        if apply(&mut patch, &prop, element, is_set) {
            accepted.push(prop);
        } else {
            refused.push(prop);
        }
    }
    if refused.is_empty() {
        let access = super::access::resolve(&call, uri).await?;
        if !access.role.can_manage() {
            return Err(DavError::forbidden(
                "Only the owner or a manager changes the properties of a shared calendar or address book",
            ));
        }
        call.cloud()
            .collections
            .update(access.owner, kind_of(&call), &access.uri, patch)
            .await?;
    }
    let body = render(
        &call.route.href(),
        &accepted.iter().collect::<Vec<_>>(),
        &refused.iter().collect::<Vec<_>>(),
    );
    let mut response = Response::new(Body::from(body));
    *response.status_mut() = StatusCode::MULTI_STATUS;
    response.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/xml; charset=utf-8"),
    );
    Ok(response)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::xml::tree::parse;

    #[test]
    fn mkcalendar_bodies_yield_name_color_and_components() {
        let xml = r#"<c:mkcalendar xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:d="DAV:" xmlns:i="http://apple.com/ns/ical/"><d:set><d:prop><d:displayname>Team</d:displayname><i:calendar-color>#ff0000</i:calendar-color><c:supported-calendar-component-set><c:comp name="vevent"/></c:supported-calendar-component-set></d:prop></d:set></c:mkcalendar>"#;
        let root = parse(xml).unwrap();
        let mut patch = CollectionPatch::default();
        for (prop, element, is_set) in assignments(root.as_ref()) {
            apply(&mut patch, &prop, element, is_set);
        }
        assert_eq!(patch.display_name.as_deref(), Some("Team"));
        assert_eq!(patch.color.as_deref(), Some("#ff0000"));
        assert_eq!(components_of(root.as_ref()), ["VEVENT"]);
    }

    #[test]
    fn extended_mkcol_declares_what_it_creates() {
        let xml = r#"<d:mkcol xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav"><d:set><d:prop><d:resourcetype><d:collection/><card:addressbook/></d:resourcetype></d:prop></d:set></d:mkcol>"#;
        let root = parse(xml).unwrap();
        assert!(declares(root.as_ref(), NS_CARD, "addressbook"));
        assert!(!declares(root.as_ref(), NS_CAL, "calendar"));
    }

    #[test]
    fn removals_clear_the_value() {
        let xml = r#"<d:propertyupdate xmlns:d="DAV:"><d:remove><d:prop><d:displayname/></d:prop></d:remove></d:propertyupdate>"#;
        let root = parse(xml).unwrap();
        let mut patch = CollectionPatch::default();
        for (prop, element, is_set) in assignments(root.as_ref()) {
            apply(&mut patch, &prop, element, is_set);
        }
        assert_eq!(patch.display_name.as_deref(), Some(""));
    }
}
