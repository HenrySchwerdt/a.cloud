use super::features::Edit;
use crate::model::{DataValidation, Sheet};
use crate::xml::{Container, Element, escape_attr, escape_text};

const KINDS: [&str; 7] = [
    "list",
    "whole",
    "decimal",
    "date",
    "time",
    "textLength",
    "custom",
];

fn flag(element: &Element, key: &str) -> bool {
    matches!(element.attr(key), Some("1" | "true"))
}

fn validation_of(element: &Element) -> Option<DataValidation> {
    let kind = element.attr("type")?;
    if !KINDS.contains(&kind) {
        return None;
    }
    let formulas = ["formula1", "formula2"]
        .iter()
        .filter_map(|name| element.child(name))
        .map(Element::text)
        .collect();
    let text = |key: &str| {
        element
            .attr(key)
            .filter(|v| !v.is_empty())
            .map(str::to_owned)
    };
    Some(DataValidation {
        range: element.attr("sqref")?.to_owned(),
        kind: kind.to_owned(),
        operator: text("operator"),
        formulas,
        allow_blank: flag(element, "allowBlank"),
        dropdown: flag(element, "showDropDown").then_some(false),
        error_style: text("errorStyle"),
        error: text("error"),
        prompt: text("prompt"),
    })
}

pub fn read_data_validations(top: &Element) -> Vec<DataValidation> {
    top.child("dataValidations")
        .into_iter()
        .flat_map(Element::elements)
        .filter(|e| e.local_name() == "dataValidation")
        .filter_map(validation_of)
        .collect()
}

fn attribute(name: &str, value: &str) -> String {
    let mut escaped = String::new();
    escape_attr(value, &mut escaped);
    format!(" {name}=\"{escaped}\"")
}

fn validation_xml(validation: &DataValidation) -> String {
    let mut head = attribute("type", &validation.kind);
    if let Some(style) = &validation.error_style {
        head.push_str(&attribute("errorStyle", style));
    }
    if let Some(operator) = &validation.operator {
        head.push_str(&attribute("operator", operator));
    }
    if validation.allow_blank {
        head.push_str(" allowBlank=\"1\"");
    }
    if validation.dropdown == Some(false) {
        head.push_str(" showDropDown=\"1\"");
    }
    if let Some(prompt) = &validation.prompt {
        head.push_str(" showInputMessage=\"1\"");
        head.push_str(&attribute("prompt", prompt));
    }
    if let Some(error) = &validation.error {
        head.push_str(" showErrorMessage=\"1\"");
        head.push_str(&attribute("error", error));
    } else {
        head.push_str(" showErrorMessage=\"1\"");
    }
    head.push_str(&attribute("sqref", &validation.range));
    let formulas: String = validation
        .formulas
        .iter()
        .take(2)
        .enumerate()
        .map(|(index, formula)| {
            let mut escaped = String::new();
            escape_text(formula, &mut escaped);
            format!("<formula{0}>{escaped}</formula{0}>", index + 1)
        })
        .collect();
    format!("<dataValidation{head}>{formulas}</dataValidation>")
}

pub fn data_validations_edit(
    root: &Container,
    base: &Sheet,
    new: &Sheet,
    replace: impl Fn(&Container, &str, Option<String>) -> Option<Edit>,
) -> Option<Edit> {
    if base.data_validations == new.data_validations {
        return None;
    }
    let text = (!new.data_validations.is_empty()).then(|| {
        let items: String = new.data_validations.iter().map(validation_xml).collect();
        format!(
            "<dataValidations count=\"{}\">{items}</dataValidations>",
            new.data_validations.len()
        )
    });
    replace(root, "dataValidations", text)
}
