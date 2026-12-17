#![expect(clippy::expect_used, clippy::panic)]

use std::fs;
use std::path::Path;

use acloud_office::{
    AutoFilter, CfRule, CfStyle, ConditionalFormat, FilterColumn, FilterCondition, Limits,
    OfficeKind, OfficeModel, Package, SpreadsheetModel, open, save,
};
use serde_json::json;

fn model_of(bytes: &[u8]) -> SpreadsheetModel {
    match open(OfficeKind::Spreadsheet, bytes.to_vec(), &Limits::STANDARD)
        .expect("open")
        .model
    {
        OfficeModel::Spreadsheet(model) => model,
        _ => panic!("kind"),
    }
}

fn part(bytes: &[u8], name: &str) -> Option<String> {
    let mut package = Package::open(bytes.to_vec(), Limits::STANDARD).expect("package");
    package
        .contains(name)
        .then(|| package.read_text(name).expect("text"))
}

fn rows_of(xml: &str) -> Vec<String> {
    xml.split("<row ")
        .skip(1)
        .map(|r| format!("<row {}", r.split("</row>").next().unwrap_or("")))
        .collect()
}

fn save_model(bytes: &[u8], model: SpreadsheetModel) -> Vec<u8> {
    save(
        OfficeKind::Spreadsheet,
        bytes.to_vec(),
        &OfficeModel::Spreadsheet(model),
        &Limits::STANDARD,
    )
    .expect("save")
}

#[test]
fn tab_names_order_colour_and_hidden_state_survive_a_save() {
    let bytes =
        fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/xlsx/lo-book.xlsx"))
            .expect("read");
    let mut model = model_of(&bytes);
    let first = model.sheets[0].clone();
    let mut copy = first.clone();
    copy.id = "sn_copy".into();
    copy.name = "Copy of first".into();
    copy.tab_color = Some("#00AA55".into());
    let mut added = first.clone();
    added.id = "sn_third".into();
    added.name = "Third".into();
    model.sheets[0].name = "Renamed".into();
    model.sheets[0].tab_color = Some("#FF0000".into());
    model.sheets.insert(1, copy);
    model.sheets.push(added);
    model.sheets.swap(0, 2);
    model.sheets[3].state = "hidden".into();
    let saved = save_model(&bytes, model.clone());
    let reopened = model_of(&saved);
    let names: Vec<&str> = reopened.sheets.iter().map(|s| s.name.as_str()).collect();
    assert_eq!(names.len(), model.sheets.len());
    assert_eq!(names, ["Second sheet", "Copy of first", "Renamed", "Third"]);
    assert!(names.contains(&"Renamed") && names.contains(&"Copy of first"));
    let by_name = |name: &str| {
        reopened
            .sheets
            .iter()
            .find(|s| s.name == name)
            .expect("sheet")
    };
    assert_eq!(by_name("Renamed").tab_color.as_deref(), Some("#FF0000"));
    assert_eq!(
        by_name("Copy of first").tab_color.as_deref(),
        Some("#00AA55")
    );
    assert_eq!(by_name("Copy of first").state, "visible");
    assert_eq!(by_name("Third").state, "hidden");
    let cleared = {
        let mut next = reopened.clone();
        for sheet in &mut next.sheets {
            sheet.tab_color = None;
        }
        save_model(&saved, next)
    };
    assert!(
        model_of(&cleared)
            .sheets
            .iter()
            .all(|s| s.tab_color.is_none())
    );
}

fn corpus(name: &str) -> Vec<u8> {
    fs::read(
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("tests/corpus/xlsx")
            .join(name),
    )
    .expect("read")
}

#[test]
fn filters_and_conditional_formats_are_written_and_read_back() {
    let bytes = corpus("lo-book.xlsx");
    let mut model = model_of(&bytes);
    model.sheets[0].auto_filter = Some(sample_filter());
    model.sheets[0].conditional_formats = sample_formats();
    let saved = save_model(&bytes, model.clone());
    let reopened = model_of(&saved);
    assert_eq!(reopened.sheets[0].auto_filter, model.sheets[0].auto_filter);
    assert_eq!(
        reopened.sheets[0].conditional_formats,
        model.sheets[0].conditional_formats
    );
    let styles = part(&saved, "xl/styles.xml").expect("styles");
    assert!(styles.contains("<dxfs count=\"2\">"));
    let sheet = part(&saved, "xl/worksheets/sheet1.xml").expect("sheet");
    assert!(sheet.contains("<autoFilter ref=\"A1:B6\">"));
    assert!(sheet.contains("type=\"duplicateValues\""));
    let mut cleared = reopened;
    cleared.sheets[0].auto_filter = None;
    cleared.sheets[0].conditional_formats.clear();
    let again = model_of(&save_model(&saved, cleared));
    assert!(again.sheets[0].auto_filter.is_none());
    assert!(again.sheets[0].conditional_formats.is_empty());
}

fn sample_filter() -> AutoFilter {
    AutoFilter {
        range: "A1:B6".into(),
        columns: vec![
            FilterColumn {
                col: 0,
                values: Some(vec!["a".into(), String::new()]),
                ..FilterColumn::default()
            },
            FilterColumn {
                col: 1,
                values: None,
                conditions: vec![
                    FilterCondition {
                        op: "greaterThan".into(),
                        value: "3".into(),
                    },
                    FilterCondition {
                        op: "contains".into(),
                        value: "x&y".into(),
                    },
                ],
                all: false,
            },
        ],
    }
}

fn sample_formats() -> Vec<ConditionalFormat> {
    let red = CfStyle {
        fill: Some("#FFC7CE".into()),
        color: Some("#9C0006".into()),
        bold: Some(true),
    };
    let blue_text = CfStyle {
        fill: None,
        color: Some("#0000FF".into()),
        bold: None,
    };
    vec![
        ConditionalFormat {
            range: "B2:B6".into(),
            rules: vec![
                CfRule {
                    kind: "cellIs".into(),
                    operator: Some("between".into()),
                    formulas: vec!["1".into(), "5".into()],
                    text: None,
                    style: red.clone(),
                },
                CfRule {
                    kind: "containsText".into(),
                    text: Some("so \"much\"".into()),
                    style: blue_text,
                    ..CfRule::default()
                },
            ],
        },
        ConditionalFormat {
            range: "A2:A6".into(),
            rules: vec![CfRule {
                kind: "duplicateValues".into(),
                style: red,
                ..CfRule::default()
            }],
        },
    ]
}

#[test]
fn existing_conditional_formats_and_filters_are_read_and_unsupported_rules_stay() {
    for name in [
        "cond_format01.xlsx",
        "cond_format02.xlsx",
        "cond_format03.xlsx",
        "cond_format04.xlsx",
        "autofilter01.xlsx",
    ] {
        let bytes = corpus(name);
        let model = model_of(&bytes);
        let before = part(&bytes, "xl/worksheets/sheet1.xml").expect("sheet");
        let mut changed = model.clone();
        changed.sheets[0].conditional_formats.clear();
        let saved = save_model(&bytes, changed);
        let after = part(&saved, "xl/worksheets/sheet1.xml").expect("sheet");
        let unsupported = before.matches("<conditionalFormatting").count()
            - model.sheets[0].conditional_formats.len();
        assert_eq!(
            after.matches("<conditionalFormatting").count(),
            unsupported,
            "{name}"
        );
        assert_eq!(
            after.contains("<autoFilter"),
            before.contains("<autoFilter"),
            "{name}"
        );
    }
}

fn column_chart(id: &str, title: &str) -> acloud_office::Chart {
    use acloud_office::{Chart, ChartAnchor, ChartSeries};
    Chart {
        id: id.into(),
        kind: "bar".into(),
        title: Some(title.into()),
        x_title: Some("Region".into()),
        y_title: Some("Units".into()),
        categories: Some("Sheet1!$A$2:$A$4".into()),
        series: vec![ChartSeries {
            name: Some("Sales & more".into()),
            values: "Sheet1!$B$2:$B$4".into(),
        }],
        from: ChartAnchor { col: 3, row: 1 },
        to: ChartAnchor { col: 10, row: 16 },
    }
}

fn check_new_chart(saved: &[u8]) -> SpreadsheetModel {
    let reopened = model_of(saved);
    let charts = &reopened.sheets[0].charts;
    assert_eq!(charts.len(), 1);
    assert_eq!(charts[0].title.as_deref(), Some("Sales"));
    assert_eq!(charts[0].series[0].name.as_deref(), Some("Sales & more"));
    assert_eq!(charts[0].series[0].values, "Sheet1!$B$2:$B$4");
    assert_eq!(charts[0].categories.as_deref(), Some("Sheet1!$A$2:$A$4"));
    assert_eq!(charts[0].x_title.as_deref(), Some("Region"));
    assert_eq!(charts[0].y_title.as_deref(), Some("Units"));
    assert_eq!(
        (charts[0].from, charts[0].to),
        (column_chart("", "").from, column_chart("", "").to)
    );
    assert!(part(saved, "xl/drawings/drawing1.xml").is_some());
    assert!(part(saved, &charts[0].id).is_some());
    let sheet = part(saved, "xl/worksheets/sheet1.xml").expect("sheet");
    assert!(sheet.contains("<drawing "));
    reopened
}

fn edit_chart(saved: &[u8], reopened: &SpreadsheetModel) -> SpreadsheetModel {
    let mut edited = reopened.clone();
    edited.sheets[0].charts[0].kind = "line".into();
    edited.sheets[0].charts[0].title = Some("Trend".into());
    let second = model_of(&save_model(saved, edited));
    assert_eq!(second.sheets[0].charts[0].kind, "line");
    assert_eq!(second.sheets[0].charts[0].title.as_deref(), Some("Trend"));
    second
}

#[test]
fn a_new_chart_is_written_with_its_parts_and_read_back_then_edited_and_removed() {
    let bytes = corpus("lo-book.xlsx");
    let mut model = model_of(&bytes);
    model.sheets[0].charts = vec![column_chart("new-1", "Sales")];
    let saved = save_model(&bytes, model);
    let reopened = check_new_chart(&saved);
    let chart_part = reopened.sheets[0].charts[0].id.clone();
    let second = edit_chart(&saved, &reopened);

    let mut gone = second.clone();
    gone.sheets[0].charts.clear();
    let removed = save_model(&save_model(&saved, second), gone);
    assert!(model_of(&removed).sheets[0].charts.is_empty());
    assert!(part(&removed, &chart_part).is_none());
}

#[test]
fn charts_from_other_programs_are_read_and_kept() {
    for name in ["chart_bar01.xlsx", "chart_line01.xlsx"] {
        let bytes = corpus(name);
        let model = model_of(&bytes);
        assert_eq!(model.sheets[0].charts.len(), 1, "{name}");
        let saved = save_model(&bytes, model.clone());
        assert_eq!(model_of(&saved), model, "{name}");
        let mut changed = model;
        changed.sheets[0].cells.clear();
        let after = save_model(&bytes, changed);
        assert_eq!(model_of(&after).sheets[0].charts.len(), 1, "{name}");
    }
}

#[test]
fn deleting_the_first_row_and_formatting_in_one_batch_keeps_rows_together() {
    use acloud_office::{OfficeKind, SpreadsheetPatch, apply_patch, blank_file};
    let bytes = blank_file(OfficeKind::Spreadsheet).expect("blank");
    let mut model = model_of(&bytes);
    let ids: Vec<String> = (2..=1001).map(|n| format!("r{n}")).collect();
    let patch: SpreadsheetPatch = serde_json::from_value(json!({
        "styles": [{"numFmt": "0.00", "font": null, "fill": null, "border": null, "align": null}],
        "definedNames": null, "activeSheet": null, "sheetOrder": null, "addedSheets": [], "removedSheets": [],
        "sheets": [{
            "id": model.sheets[0].id, "name": null, "state": null, "tabColor": null,
            "rowIds": ids, "colIds": null,
            "cells": {
                "r1:c1": null, "r1:c2": null,
                "r2:c1": {"v": "apple"}, "r2:c2": {"v": 3},
                "r3:c1": {"v": "pear"}, "r3:c2": {"v": 8, "s": 1},
                "r4:c1": {"v": "apple"}, "r4:c2": {"v": 5}
            },
            "rows": {}, "cols": {}, "merges": null, "frozen": null,
            "autoFilter": null, "conditionalFormats": null, "charts": null
        }]
    }))
    .expect("patch");
    apply_patch(&mut model, &patch).expect("apply");
    let saved = save_model(&bytes, model);
    let xml = part(&saved, "xl/worksheets/sheet1.xml").expect("sheet");
    let rows = rows_of(&xml);
    assert_eq!(rows.len(), 3, "{xml}");
    assert!(
        rows[1].contains("<c r=\"B2\" s=\"1\"><v>8</v>"),
        "{}",
        rows[1]
    );
}

#[test]
fn a_new_sheet_keeps_the_numbered_id_the_editor_gave_it_after_a_reload() {
    let bytes = corpus("lo-book.xlsx");
    let mut model = model_of(&bytes);
    let mut first = model.sheets[0].clone();
    first.id = "s9".into();
    first.name = "Nine".into();
    let mut second = model.sheets[0].clone();
    second.id = "s7".into();
    second.name = "Seven".into();
    model.sheets.push(first);
    model.sheets.push(second);
    let reopened = model_of(&save_model(&bytes, model));
    let ids: Vec<(&str, &str)> = reopened
        .sheets
        .iter()
        .map(|s| (s.id.as_str(), s.name.as_str()))
        .collect();
    assert!(ids.contains(&("s9", "Nine")) && ids.contains(&("s7", "Seven")));
}
