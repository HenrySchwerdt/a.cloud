use crate::model::{Geometry, Point};
use crate::xml::{Element, Node};

const ROTATION_UNIT: f64 = 60_000.0;

fn int(element: &Element, key: &str) -> Option<i64> {
    element.attr(key)?.parse().ok()
}

pub fn xfrm_of(shape: &Element) -> Option<&Element> {
    match shape.local_name() {
        "graphicFrame" => shape.child("xfrm"),
        "grpSp" => shape.child("grpSpPr")?.child("xfrm"),
        _ => shape.child("spPr")?.child("xfrm"),
    }
}

pub fn read_geometry(shape: &Element) -> Option<Geometry> {
    let xfrm = xfrm_of(shape)?;
    let off = xfrm.child("off")?;
    let ext = xfrm.child("ext")?;
    Some(Geometry {
        x: int(off, "x")?,
        y: int(off, "y")?,
        cx: int(ext, "cx")?,
        cy: int(ext, "cy")?,
        rotation: int(xfrm, "rot")
            .filter(|r| *r != 0)
            .map(|r| r as f64 / ROTATION_UNIT),
        flip_h: (xfrm.attr("flipH") == Some("1")).then_some(true),
        flip_v: (xfrm.attr("flipV") == Some("1")).then_some(true),
    })
}

pub fn line_points(geometry: &Geometry) -> (Point, Point) {
    let (x2, y2) = (geometry.x + geometry.cx, geometry.y + geometry.cy);
    let start_x = if geometry.flip_h == Some(true) {
        x2
    } else {
        geometry.x
    };
    let end_x = if geometry.flip_h == Some(true) {
        geometry.x
    } else {
        x2
    };
    let start_y = if geometry.flip_v == Some(true) {
        y2
    } else {
        geometry.y
    };
    let end_y = if geometry.flip_v == Some(true) {
        geometry.y
    } else {
        y2
    };
    (
        Point {
            x: start_x,
            y: start_y,
        },
        Point { x: end_x, y: end_y },
    )
}

pub fn line_geometry(start: Point, end: Point, rotation: Option<f64>) -> Geometry {
    Geometry {
        x: start.x.min(end.x),
        y: start.y.min(end.y),
        cx: (end.x - start.x).abs(),
        cy: (end.y - start.y).abs(),
        rotation,
        flip_h: (end.x < start.x).then_some(true),
        flip_v: (end.y < start.y).then_some(true),
    }
}

fn set_pair(parent: &mut Element, name: &str, first: (&str, i64), second: (&str, i64)) {
    if parent.child(name).is_none() {
        parent
            .children
            .insert(0, Node::Element(Element::new(&format!("a:{name}"))));
    }
    if let Some(element) = parent.child_mut(name) {
        element.set_attr(first.0, &first.1.to_string());
        element.set_attr(second.0, &second.1.to_string());
    }
}

pub fn write_xfrm(shape: &mut Element, geometry: &Geometry) {
    let local = shape.local_name().to_owned();
    let holder: &mut Element = match local.as_str() {
        "graphicFrame" => shape,
        "grpSp" => match shape.child_mut("grpSpPr") {
            Some(properties) => properties,
            None => return,
        },
        _ => match shape.child_mut("spPr") {
            Some(properties) => properties,
            None => return,
        },
    };
    if holder.child("xfrm").is_none() {
        let tag = if local == "graphicFrame" {
            "p:xfrm"
        } else {
            "a:xfrm"
        };
        let at = if local == "graphicFrame" {
            1.min(holder.children.len())
        } else {
            0
        };
        holder.children.insert(at, Node::Element(Element::new(tag)));
    }
    let Some(xfrm) = holder.child_mut("xfrm") else {
        return;
    };
    xfrm.remove_attr("rot");
    xfrm.remove_attr("flipH");
    xfrm.remove_attr("flipV");
    if let Some(rotation) = geometry.rotation.filter(|r| *r != 0.0) {
        xfrm.set_attr(
            "rot",
            &format!("{}", (rotation * ROTATION_UNIT).round() as i64),
        );
    }
    if geometry.flip_h == Some(true) {
        xfrm.set_attr("flipH", "1");
    }
    if geometry.flip_v == Some(true) {
        xfrm.set_attr("flipV", "1");
    }
    set_pair(xfrm, "ext", ("cx", geometry.cx), ("cy", geometry.cy));
    set_pair(xfrm, "off", ("x", geometry.x), ("y", geometry.y));
}
