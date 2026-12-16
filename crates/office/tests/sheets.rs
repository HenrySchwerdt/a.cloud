#![expect(clippy::expect_used, clippy::panic)]

use std::fs;
use std::path::Path;

use acloud_office::{Limits, OfficeKind, OfficeModel, Package, SpreadsheetModel, open, save};
use serde_json::json;

fn files() -> Vec<std::path::PathBuf> {
    let directory = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/xlsx");
    let mut files: Vec<_> = fs::read_dir(directory)
        .expect("dir")
        .flatten()
        .map(|e| e.path())
        .collect();
    files.sort();
    files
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
fn changing_one_cell_changes_only_that_cell() {
    let mut tested = 0;
    for path in files() {
        let bytes = fs::read(&path).expect("read");
        let mut model = model_of(&bytes);
        let target = model.sheets.iter().enumerate().find_map(|(i, s)| {
            s.cells
                .iter()
                .find(|(_, c)| c.f.is_none() && c.v.is_some())
                .map(|(k, _)| (i, k.clone()))
        });
        let Some((index, key)) = target else { continue };
        model.sheets[index].cells.get_mut(&key).expect("cell").v = Some(json!(4242.5));
        let saved = save_model(&bytes, model.clone());
        assert_eq!(
            model_of(&saved),
            model,
            "{}: reopened model differs",
            path.display()
        );
        let sheet_part = format!("xl/worksheets/sheet{}.xml", index + 1);
        let before = part(&bytes, &sheet_part).unwrap_or_default();
        let after = part(&saved, &sheet_part).unwrap_or_default();
        let (old_rows, new_rows) = (rows_of(&before), rows_of(&after));
        assert_eq!(old_rows.len(), new_rows.len(), "{}", path.display());
        let differing = old_rows
            .iter()
            .zip(&new_rows)
            .filter(|(a, b)| a != b)
            .count();
        assert_eq!(differing, 1, "{}: {differing} rows changed", path.display());
        tested += 1;
    }
    assert!(tested >= 20, "only {tested} files tested");
}

#[test]
fn inserting_a_row_shifts_everything_below_and_keeps_the_rest() {
    let bytes =
        fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/xlsx/lo-book.xlsx"))
            .expect("read");
    let mut model = model_of(&bytes);
    let sheet = &mut model.sheets[0];
    sheet.row_ids.insert(1, "n_row".into());
    let saved = save_model(&bytes, model);
    let reopened = model_of(&saved);
    assert_eq!(
        reopened.sheets[0].cells.len(),
        model_of(&bytes).sheets[0].cells.len()
    );
    assert!(
        reopened.sheets[0].cells.contains_key("r3:c1"),
        "row below moved down"
    );
    assert!(
        !reopened.sheets[0].cells.contains_key("r2:c1"),
        "inserted row is empty"
    );
}

#[test]
fn adding_a_string_and_a_style_appends_to_the_shared_tables_only() {
    let bytes =
        fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/xlsx/format01.xlsx"))
            .expect("read");
    let mut model = model_of(&bytes);
    let style = acloud_office::CellStyle {
        num_fmt: Some("0.000".into()),
        font: Some(acloud_office::CellFont {
            bold: Some(true),
            color: Some("#FF0000".into()),
            size: Some(14.0),
            ..Default::default()
        }),
        fill: Some("#FFFF00".into()),
        ..Default::default()
    };
    model.styles.push(style.clone());
    let id = (model.styles.len() - 1) as u32;
    model.sheets[0].cells.insert(
        "r9:c9".into(),
        acloud_office::Cell {
            v: Some(json!("fresh text")),
            s: Some(id),
            ..Default::default()
        },
    );
    model.sheets[0].row_ids = (1..=9).map(|n| format!("r{n}")).collect();
    model.sheets[0].col_ids = (1..=9).map(|n| format!("c{n}")).collect();
    let saved = save_model(&bytes, model.clone());
    let reopened = model_of(&saved);
    assert_eq!(
        reopened.styles.last().map(|s| s.num_fmt.clone()),
        Some(Some("0.000".into()))
    );
    assert_eq!(
        reopened.sheets[0].cells["r9:c9"].v,
        Some(json!("fresh text"))
    );
    let font = reopened.styles[id as usize].font.clone().expect("font");
    assert_eq!((font.bold, font.size), (Some(true), Some(14.0)));
    assert_eq!(
        reopened.styles[id as usize].fill.as_deref(),
        Some("#FFFF00")
    );
}

#[test]
fn a_shared_formula_group_is_split_when_one_member_changes() {
    for path in files() {
        let bytes = fs::read(&path).expect("read");
        let xml = part(&bytes, "xl/worksheets/sheet1.xml").unwrap_or_default();
        if !xml.contains("t=\"shared\"") {
            continue;
        }
        let mut model = model_of(&bytes);
        let key = model.sheets[0]
            .cells
            .iter()
            .find(|(_, c)| c.f.is_some())
            .map(|(k, _)| k.clone())
            .expect("formula");
        model.sheets[0].cells.get_mut(&key).expect("cell").f = Some("1+1".into());
        let saved = save_model(&bytes, model.clone());
        assert_eq!(model_of(&saved), model);
    }
}

#[test]
fn removing_and_adding_a_sheet_keeps_other_sheets_byte_for_byte() {
    let bytes =
        fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/xlsx/lo-book.xlsx"))
            .expect("read");
    let mut model = model_of(&bytes);
    let mut added = model.sheets[1].clone();
    added.id = "n_new".into();
    added.name = "Added".into();
    model.sheets.push(added);
    let saved = save_model(&bytes, model.clone());
    let reopened = model_of(&saved);
    assert_eq!(reopened.sheets.len(), 3);
    assert_eq!(reopened.sheets[2].name, "Added");
    assert_eq!(
        part(&bytes, "xl/worksheets/sheet1.xml"),
        part(&saved, "xl/worksheets/sheet1.xml")
    );
    model.sheets.remove(0);
    let again = save_model(&saved, reopened_without_first(reopened));
    assert_eq!(model_of(&again).sheets.len(), 2);
}

fn reopened_without_first(mut model: SpreadsheetModel) -> SpreadsheetModel {
    model.sheets.remove(0);
    model
}

fn shared_formula_book() -> Vec<u8> {
    use std::io::Write;
    let parts: [(&str, &str); 5] = [
        (
            "[Content_Types].xml",
            "<?xml version=\"1.0\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/></Types>",
        ),
        (
            "_rels/.rels",
            "<?xml version=\"1.0\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>",
        ),
        (
            "xl/workbook.xml",
            "<?xml version=\"1.0\"?><workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets><sheet name=\"S\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>",
        ),
        (
            "xl/_rels/workbook.xml.rels",
            "<?xml version=\"1.0\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/></Relationships>",
        ),
        (
            "xl/worksheets/sheet1.xml",
            "<?xml version=\"1.0\"?><worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData><row r=\"1\"><c r=\"A1\"><v>1</v></c><c r=\"B1\"><f t=\"shared\" ref=\"B1:B3\" si=\"0\">A1*2</f><v>2</v></c></row><row r=\"2\"><c r=\"A2\"><v>2</v></c><c r=\"B2\"><f t=\"shared\" si=\"0\"/><v>4</v></c></row><row r=\"3\"><c r=\"A3\"><v>3</v></c><c r=\"B3\"><f t=\"shared\" si=\"0\"/><v>6</v></c></row></sheetData></worksheet>",
        ),
    ];
    let mut writer = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for (name, body) in parts {
        writer
            .start_file(name, zip::write::SimpleFileOptions::default())
            .expect("start");
        writer.write_all(body.as_bytes()).expect("write");
    }
    writer.finish().expect("finish").into_inner()
}

#[test]
fn shared_formulas_are_expanded_and_split_without_corrupting_the_group() {
    let bytes = shared_formula_book();
    let mut model = model_of(&bytes);
    assert_eq!(model.sheets[0].cells["r3:c2"].f.as_deref(), Some("A3*2"));
    model.sheets[0].cells.get_mut("r2:c2").expect("cell").f = Some("1+1".into());
    let saved = save_model(&bytes, model);
    let xml = part(&saved, "xl/worksheets/sheet1.xml").expect("sheet");
    assert!(!xml.contains("shared"), "{xml}");
    let reopened = model_of(&saved);
    let formulas: Vec<_> = ["r1:c2", "r2:c2", "r3:c2"]
        .iter()
        .map(|k| reopened.sheets[0].cells[*k].f.clone())
        .collect();
    assert_eq!(
        formulas,
        vec![Some("A1*2".into()), Some("1+1".into()), Some("A3*2".into())]
    );
}

#[test]
fn the_active_sheet_is_saved_and_only_one_sheet_stays_selected() {
    let bytes =
        fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/xlsx/lo-book.xlsx"))
            .expect("read");
    let mut model = model_of(&bytes);
    assert_eq!(model.active_sheet, model.sheets[0].id);
    model.active_sheet = model.sheets[1].id.clone();
    let saved = save_model(&bytes, model.clone());
    assert_eq!(model_of(&saved).active_sheet, model.sheets[1].id);
    let first = part(&saved, "xl/worksheets/sheet1.xml").expect("sheet");
    let second = part(&saved, "xl/worksheets/sheet2.xml").expect("sheet");
    assert!(!first.contains("tabSelected=\"true\"") && !first.contains("tabSelected=\"1\""));
    assert!(second.contains("tabSelected=\"1\""));
}
