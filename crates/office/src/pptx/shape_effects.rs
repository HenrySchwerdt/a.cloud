use crate::xml::{Element, Node};

const SHADOW: &str = "<a:effectLst xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\"><a:outerShdw blurRad=\"50800\" dist=\"38100\" dir=\"2700000\" algn=\"tl\" rotWithShape=\"0\"><a:srgbClr val=\"000000\"><a:alpha val=\"40000\"/></a:srgbClr></a:outerShdw></a:effectLst>";

pub(super) fn set_shadow(properties: &mut Element, shadow: bool) {
    properties.remove_child("effectLst");
    if !shadow {
        return;
    }
    let Ok(mut effects) = crate::xml::parse_xml(SHADOW, &crate::limits::Limits::STANDARD) else {
        return;
    };
    effects.remove_attr("xmlns:a");
    let at = properties
        .children
        .iter()
        .rposition(|n| {
            matches!(n, Node::Element(e) if matches!(e.local_name(), "xfrm" | "custGeom" | "prstGeom" | "noFill" | "solidFill" | "gradFill" | "blipFill" | "pattFill" | "grpFill" | "ln"))
        })
        .map_or(0, |i| i + 1);
    properties.children.insert(at, Node::Element(effects));
}
