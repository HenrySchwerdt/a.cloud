use super::features::Edit;
use crate::model::{AutoFilter, FilterColumn, FilterCondition, Sheet};
use crate::xml::{Container, Element, escape_attr};

const WILDCARD_OPS: [(&str, &str, &str); 4] = [
    ("contains", "*", "*"),
    ("beginsWith", "", "*"),
    ("endsWith", "*", ""),
    ("notContains", "*", "*"),
];

fn condition_of(element: &Element) -> Option<FilterCondition> {
    let value = element.attr("val")?.to_owned();
    let op = element.attr("operator").unwrap_or("equal");
    if matches!(op, "equal" | "notEqual") {
        let negated = op == "notEqual";
        for (name, head, tail) in WILDCARD_OPS {
            let wants_negated = name == "notContains";
            if negated != wants_negated {
                continue;
            }
            let inner = value
                .strip_prefix(head)
                .and_then(|rest| rest.strip_suffix(tail));
            if let Some(inner) = inner.filter(|_| !head.is_empty() || !tail.is_empty()) {
                return Some(FilterCondition {
                    op: name.to_owned(),
                    value: inner.to_owned(),
                });
            }
        }
    }
    Some(FilterCondition {
        op: op.to_owned(),
        value,
    })
}

fn column_of(element: &Element) -> Option<FilterColumn> {
    let col: u32 = element.attr("colId")?.parse().ok()?;
    if let Some(filters) = element.child("filters") {
        let mut values: Vec<String> = filters
            .elements()
            .filter(|f| f.local_name() == "filter")
            .filter_map(|f| f.attr("val").map(str::to_owned))
            .collect();
        if matches!(filters.attr("blank"), Some("1" | "true")) {
            values.push(String::new());
        }
        let others = filters.elements().any(|f| f.local_name() != "filter");
        return (!others).then_some(FilterColumn {
            col,
            values: Some(values),
            ..FilterColumn::default()
        });
    }
    let custom = element.child("customFilters")?;
    let conditions: Vec<FilterCondition> = custom
        .elements()
        .filter(|c| c.local_name() == "customFilter")
        .filter_map(condition_of)
        .collect();
    (!conditions.is_empty()).then_some(FilterColumn {
        col,
        values: None,
        conditions,
        all: matches!(custom.attr("and"), Some("1" | "true")),
    })
}

pub fn read_auto_filter(top: &Element) -> Option<AutoFilter> {
    let element = top.child("autoFilter")?;
    Some(AutoFilter {
        range: element.attr("ref")?.to_owned(),
        columns: element
            .elements()
            .filter(|c| c.local_name() == "filterColumn")
            .filter_map(column_of)
            .collect(),
    })
}

fn condition_xml(condition: &FilterCondition) -> String {
    let (operator, value) = match condition.op.as_str() {
        "contains" => ("equal", format!("*{}*", condition.value)),
        "beginsWith" => ("equal", format!("{}*", condition.value)),
        "endsWith" => ("equal", format!("*{}", condition.value)),
        "notContains" => ("notEqual", format!("*{}*", condition.value)),
        other => (other, condition.value.clone()),
    };
    let mut escaped = String::new();
    escape_attr(&value, &mut escaped);
    format!("<customFilter operator=\"{operator}\" val=\"{escaped}\"/>")
}

fn column_xml(column: &FilterColumn) -> String {
    let inner = match &column.values {
        Some(values) => {
            let blank = values.iter().any(String::is_empty);
            let items: String = values
                .iter()
                .filter(|v| !v.is_empty())
                .map(|v| {
                    let mut escaped = String::new();
                    escape_attr(v, &mut escaped);
                    format!("<filter val=\"{escaped}\"/>")
                })
                .collect();
            let flag = if blank { " blank=\"1\"" } else { "" };
            format!("<filters{flag}>{items}</filters>")
        }
        None => {
            let items: String = column.conditions.iter().map(condition_xml).collect();
            let and = if column.all { " and=\"1\"" } else { "" };
            format!("<customFilters{and}>{items}</customFilters>")
        }
    };
    format!(
        "<filterColumn colId=\"{}\">{inner}</filterColumn>",
        column.col
    )
}

fn auto_filter_xml(filter: &AutoFilter) -> String {
    let columns: String = filter.columns.iter().map(column_xml).collect();
    format!(
        "<autoFilter ref=\"{}\">{columns}</autoFilter>",
        filter.range
    )
}

pub fn auto_filter_edit(
    root: &Container,
    base: &Sheet,
    new: &Sheet,
    replace: impl Fn(&Container, &str, Option<String>) -> Option<Edit>,
) -> Option<Edit> {
    if base.auto_filter == new.auto_filter {
        return None;
    }
    replace(
        root,
        "autoFilter",
        new.auto_filter.as_ref().map(auto_filter_xml),
    )
}
