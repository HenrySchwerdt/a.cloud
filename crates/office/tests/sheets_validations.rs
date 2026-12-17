#![expect(clippy::expect_used, clippy::panic)]

use std::fs;
use std::path::Path;

use acloud_office::{
    AutoFilter, CfRule, CfStyle, ConditionalFormat, DataValidation, Limits, OfficeKind,
    OfficeModel, Package, SpreadsheetModel, open, save,
};

fn corpus() -> Vec<u8> {
    fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/xlsx/lo-book.xlsx"))
        .expect("read")
}

fn model_of(bytes: &[u8]) -> SpreadsheetModel {
    match open(OfficeKind::Spreadsheet, bytes.to_vec(), &Limits::STANDARD)
        .expect("open")
        .model
    {
        OfficeModel::Spreadsheet(model) => model,
        _ => panic!("kind"),
    }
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

fn sheet_xml(bytes: &[u8]) -> String {
    let mut package = Package::open(bytes.to_vec(), Limits::STANDARD).expect("package");
    package
        .read_text("xl/worksheets/sheet1.xml")
        .expect("sheet xml")
}

fn dropdown() -> DataValidation {
    DataValidation {
        range: "C2:C9".into(),
        kind: "list".into(),
        formulas: vec!["\"Open,Done & dusted,Later\"".into()],
        allow_blank: true,
        error: Some("Pick one".into()),
        prompt: Some("Status".into()),
        ..DataValidation::default()
    }
}

fn whole_number() -> DataValidation {
    DataValidation {
        range: "D2:D9".into(),
        kind: "whole".into(),
        operator: Some("between".into()),
        formulas: vec!["1".into(), "10".into()],
        dropdown: Some(false),
        error_style: Some("warning".into()),
        ..DataValidation::default()
    }
}

#[test]
fn data_validations_are_written_read_back_edited_and_removed() {
    let bytes = corpus();
    let mut model = model_of(&bytes);
    model.sheets[0].data_validations = vec![dropdown(), whole_number()];
    let saved = save_model(&bytes, model.clone());
    let reopened = model_of(&saved);
    assert_eq!(
        reopened.sheets[0].data_validations,
        model.sheets[0].data_validations
    );
    let xml = sheet_xml(&saved);
    assert!(xml.contains("<dataValidations count=\"2\">"));
    assert!(xml.contains("Open,Done &amp; dusted,Later"));
    let mut edited = reopened;
    edited.sheets[0].data_validations.remove(0);
    let second = save_model(&saved, edited);
    assert_eq!(
        model_of(&second).sheets[0].data_validations,
        vec![whole_number()]
    );
    let mut cleared = model_of(&second);
    cleared.sheets[0].data_validations.clear();
    let third = save_model(&second, cleared);
    assert!(model_of(&third).sheets[0].data_validations.is_empty());
    assert!(!sheet_xml(&third).contains("dataValidations"));
}

#[test]
fn validations_and_formats_in_one_save_keep_the_element_order() {
    let bytes = corpus();
    let mut model = model_of(&bytes);
    model.sheets[0].data_validations = vec![dropdown()];
    model.sheets[0].conditional_formats = vec![ConditionalFormat {
        range: "B2:B9".into(),
        rules: vec![CfRule {
            kind: "duplicateValues".into(),
            style: CfStyle {
                fill: Some("#f4c7c3".into()),
                ..CfStyle::default()
            },
            ..CfRule::default()
        }],
    }];
    let saved = save_model(&bytes, model);
    let xml = sheet_xml(&saved);
    let format_at = xml.find("<conditionalFormatting").expect("formatting");
    let validation_at = xml.find("<dataValidations").expect("validations");
    assert!(format_at < validation_at);
    assert_eq!(model_of(&saved).sheets[0].data_validations.len(), 1);
}

#[test]
fn ranges_moved_by_an_inserted_row_are_saved_where_the_editor_put_them() {
    let bytes = corpus();
    let mut model = model_of(&bytes);
    model.sheets[0].auto_filter = Some(AutoFilter {
        range: "A2:B7".into(),
        columns: Vec::new(),
    });
    model.sheets[0].conditional_formats = vec![ConditionalFormat {
        range: "B3:B8".into(),
        rules: vec![CfRule {
            kind: "duplicateValues".into(),
            ..CfRule::default()
        }],
    }];
    model.sheets[0].data_validations = vec![DataValidation {
        range: "C3:C8".into(),
        ..dropdown()
    }];
    let saved = save_model(&bytes, model);
    let mut moved = model_of(&saved);
    moved.sheets[0].auto_filter = Some(AutoFilter {
        range: "A3:B8".into(),
        columns: Vec::new(),
    });
    moved.sheets[0].conditional_formats[0].range = "B4:B9".into();
    moved.sheets[0].data_validations[0].range = "C4:C9".into();
    let after = save_model(&saved, moved);
    let xml = sheet_xml(&after);
    assert!(xml.contains("<autoFilter ref=\"A3:B8\""));
    assert!(xml.contains("sqref=\"B4:B9\""));
    assert!(xml.contains("sqref=\"C4:C9\""));
}
