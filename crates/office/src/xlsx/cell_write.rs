use serde_json::Value;

use super::refs::cell_name;
use super::strings::SharedStrings;
use crate::model::Cell;
use crate::xml::{Element, Node};

pub fn number_text(number: f64) -> String {
    if number.fract() == 0.0 && number.abs() < 1e15 {
        format!("{}", number as i64)
    } else {
        format!("{number}")
    }
}

fn leaf(name: &str, text: &str) -> Element {
    let mut element = Element::new(name);
    element.children.push(Node::Text(text.to_owned()));
    element
}

fn formula_element(formula: &str, base: Option<&Element>) -> Element {
    let mut element = Element::new("f");
    if let Some(original) = base.and_then(|b| b.child("f")) {
        let keep = matches!(original.attr("t"), Some("array" | "dataTable"));
        if keep {
            element.attrs = original.attrs.clone();
        }
    }
    element.children.push(Node::Text(formula.to_owned()));
    element
}

pub fn build_cell(
    cell: &Cell,
    base: Option<&Element>,
    position: (u32, u32),
    strings: &mut SharedStrings,
) -> Element {
    let mut element = Element::new("c");
    element.set_attr("r", &cell_name(position.0, position.1));
    if let Some(base) = base {
        for (key, value) in &base.attrs {
            if !matches!(key.as_str(), "r" | "s" | "t") {
                element.attrs.push((key.clone(), value.clone()));
            }
        }
    }
    if let Some(style) = cell.s {
        element.set_attr("s", &style.to_string());
    }
    if let Some(formula) = &cell.f {
        element.push(formula_element(formula, base));
    }
    set_value(&mut element, cell, strings);
    element
}

fn set_value(element: &mut Element, cell: &Cell, strings: &mut SharedStrings) {
    let has_formula = cell.f.is_some();
    if let Some(code) = &cell.e {
        element.set_attr("t", "e");
        element.push(leaf("v", code));
        return;
    }
    match &cell.v {
        Some(Value::Bool(flag)) => {
            element.set_attr("t", "b");
            element.push(leaf("v", if *flag { "1" } else { "0" }));
        }
        Some(Value::Number(number)) => {
            element.push(leaf("v", &number_text(number.as_f64().unwrap_or(0.0))));
        }
        Some(Value::String(text)) if has_formula => {
            element.set_attr("t", "str");
            element.push(leaf("v", text));
        }
        Some(Value::String(text)) => {
            let index = match &cell.rich {
                Some(runs) => strings.add_rich(runs),
                None => strings.index_of(text),
            };
            element.set_attr("t", "s");
            element.push(leaf("v", &index.to_string()));
        }
        _ => {}
    }
}
