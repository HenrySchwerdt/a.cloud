use super::corpus::{corpus_files, download, package_parts};
use super::*;

#[tokio::test(flavor = "multi_thread")]
async fn spreadsheets_patch_and_copies_leave_the_original_alone() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let id = create_office(&mut server, root, "spreadsheet", "Budget").await;
    let first = editor(&mut server, id).await;
    assert_eq!(first["kind"], "spreadsheet");
    let sheet = model(&mut server, id).await["sheets"][0]["id"]
        .as_str()
        .expect("sheet")
        .to_owned();

    let patch = json!({"styles": [], "definedNames": null, "activeSheet": null, "sheetOrder": null, "addedSheets": [], "removedSheets": [],
        "sheets": [{"id": sheet, "name": null, "state": null, "rowIds": ["r1"], "colIds": ["c1", "c2"], "cells": {"r1:c1": {"v": "Total"}, "r1:c2": {"v": 42.5}}, "rows": {}, "cols": {}, "merges": null, "frozen": null}]});
    let request = Request::new("PATCH", &format!("/office/{id}"))
        .json(&json!({"revision": first["revision"], "isCheckpoint": true, "patch": patch}));
    let (status, body) = server.send(request).await;
    assert_eq!(status, 200, "{body}");
    let saved = json_of(&body);
    assert_eq!(
        model(&mut server, id).await["sheets"][0]["cells"]["r1:c2"]["v"],
        42.5
    );

    let stale = Request::new("PATCH", &format!("/office/{id}"))
        .json(&json!({"revision": first["revision"], "isCheckpoint": false, "patch": patch}));
    let (status, body) = server.send(stale).await;
    assert_eq!(status, 409);
    assert_eq!(json_of(&body)["code"], "revision_conflict");

    let copy = Request::post(&format!("/office/{id}/copy"))
        .json(&json!({"parentId": root, "name": "Budget copy", "model": null}));
    let (status, body) = server.send(copy).await;
    assert_eq!(status, 201, "{body}");
    let copied = json_of(&body)["id"].as_i64().expect("id");
    assert_eq!(
        model(&mut server, copied).await["sheets"][0]["cells"]["r1:c1"]["v"],
        "Total"
    );
    let mut changed = model(&mut server, id).await;
    changed["sheets"][0]["cells"]["r1:c1"]["v"] = json!("Sum");
    let named = Request::post(&format!("/office/{id}/copy"))
        .json(&json!({"parentId": root, "name": "Edited copy.xlsx", "model": changed}));
    let (status, body) = server.send(named).await;
    assert_eq!(status, 201, "{body}");
    assert_eq!(
        model(&mut server, id).await["sheets"][0]["cells"]["r1:c1"]["v"],
        "Total",
        "the original is untouched"
    );
    assert_eq!(saved["file"]["name"], "Budget.xlsx");
}

#[tokio::test(flavor = "multi_thread")]
async fn cells_keep_spaces_empty_strings_and_formulas_over_http() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let id = create_office(&mut server, root, "spreadsheet", "Blanks").await;
    let first = editor(&mut server, id).await;
    let sheet = model(&mut server, id).await["sheets"][0]["id"]
        .as_str()
        .expect("sheet")
        .to_owned();
    let cells = json!({
        "r1:c1": {"v": " x "},
        "r1:c2": {"v": "", "f": "\"\""},
        "r2:c1": {"v": "a  b ", "f": "\"a  \"&\"b \""},
        "r2:c2": {"v": ""},
        "r3:c1": {"v": "\u{a0}tail  "}
    });
    let patch = json!({"styles": [], "definedNames": null, "activeSheet": null, "sheetOrder": null, "addedSheets": [], "removedSheets": [],
        "sheets": [{"id": sheet, "name": null, "state": null, "rowIds": ["r1", "r2", "r3"], "colIds": ["c1", "c2"], "cells": cells, "rows": {}, "cols": {}, "merges": null, "frozen": null}]});
    let request = Request::new("PATCH", &format!("/office/{id}"))
        .json(&json!({"revision": first["revision"], "isCheckpoint": true, "patch": patch}));
    let (status, body) = server.send(request).await;
    assert_eq!(status, 200, "{body}");
    let again = model(&mut server, id).await;
    assert_eq!(again["sheets"][0]["cells"], cells, "a patch keeps them");

    let revision = editor(&mut server, id).await["revision"]
        .as_str()
        .expect("revision")
        .to_owned();
    let (status, saved) = put_model(&mut server, id, &revision, false, &again).await;
    assert_eq!(status, 200, "{saved}");
    assert_eq!(
        model(&mut server, id).await["sheets"][0]["cells"],
        cells,
        "a full save keeps them"
    );
    let copy = Request::post(&format!("/office/{id}/copy"))
        .json(&json!({"parentId": root, "name": "Blanks copy", "model": again}));
    let (status, body) = server.send(copy).await;
    assert_eq!(status, 201, "{body}");
    let copied = json_of(&body)["id"].as_i64().expect("id");
    assert_eq!(
        model(&mut server, copied).await["sheets"][0]["cells"],
        cells
    );
}

#[tokio::test(flavor = "multi_thread")]
async fn every_spreadsheet_of_the_corpus_survives_open_edit_save_and_download_over_http() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let mut edited = 0;
    for (name, original) in corpus_files("xlsx") {
        let id = upload(&mut server, root, &name, original.clone()).await;
        let page = editor(&mut server, id).await;
        assert!(page["readOnly"].is_null(), "{name}: {}", page["readOnly"]);
        let mut book = model(&mut server, id).await;
        let revision = page["revision"].as_str().expect("revision").to_owned();
        let (status, saved) = put_model(&mut server, id, &revision, true, &book).await;
        assert_eq!(status, 200, "{name}: {saved}");
        let unchanged = package_parts(&download(&mut server, id).await);
        assert_eq!(
            unchanged,
            package_parts(&original),
            "{name}: an unchanged save changed bytes"
        );
        let Some((index, key)) = first_plain_cell(&book) else {
            continue;
        };
        book["sheets"][index]["cells"][&key]["v"] = json!(4242.5);
        let revision = saved["revision"].as_str().expect("revision").to_owned();
        let (status, saved) = put_model(&mut server, id, &revision, false, &book).await;
        assert_eq!(status, 200, "{name}: {saved}");
        let before = package_parts(&original);
        let after = package_parts(&download(&mut server, id).await);
        let allowed = [
            "[Content_Types].xml",
            "xl/_rels/workbook.xml.rels",
            "xl/calcChain.xml",
        ];
        let changed: Vec<&String> = before
            .iter()
            .filter(|(n, b)| {
                after
                    .iter()
                    .find(|(m, _)| m == n)
                    .is_none_or(|(_, a)| a != b)
            })
            .map(|(n, _)| n)
            .filter(|n| !allowed.contains(&n.as_str()))
            .collect();
        assert_eq!(
            changed.len(),
            1,
            "{name}: parts changed besides the edited sheet: {changed:?}"
        );
        assert!(
            changed[0].starts_with("xl/worksheets/sheet"),
            "{name}: {changed:?}"
        );
        edited += 1;
    }
    assert!(edited > 20, "only {edited} workbooks were edited");
}

fn first_plain_cell(book: &serde_json::Value) -> Option<(usize, String)> {
    let sheets = book["sheets"].as_array()?;
    sheets.iter().enumerate().find_map(|(index, sheet)| {
        let cells = sheet["cells"].as_object()?;
        cells
            .iter()
            .find(|(_, cell)| cell.get("f").is_none() && cell.get("v").is_some())
            .map(|(key, _)| (index, key.clone()))
    })
}
