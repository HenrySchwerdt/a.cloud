use super::*;

fn spaced_runs() -> Value {
    json!([
        {"type": "text", "text": "Hallo "},
        {"type": "text", "text": "Welt", "marks": [{"type": "bold"}]},
        {"type": "text", "text": " "},
        {"type": "tab"},
        {"type": "text", "text": "\u{a0}end  "},
        {"type": "hardBreak"},
        {"type": "text", "text": "  next line "}
    ])
}

#[tokio::test(flavor = "multi_thread")]
async fn spaces_and_empty_paragraphs_survive_save_and_copy_over_http() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let id = create_office(&mut server, root, "document", "Spaces").await;
    let revision = editor(&mut server, id).await["revision"]
        .as_str()
        .expect("revision")
        .to_owned();
    let mut document = model(&mut server, id).await;
    document["doc"]["content"][0]["content"] = spaced_runs();
    let empty = json!({"type": "paragraph", "attrs": {"id": "n_empty"}, "content": []});
    document["doc"]["content"]
        .as_array_mut()
        .expect("blocks")
        .push(empty);
    let (status, saved) = put_model(&mut server, id, &revision, true, &document).await;
    assert_eq!(status, 200, "{saved}");

    let again = model(&mut server, id).await;
    assert_eq!(
        again["doc"]["content"][0]["content"],
        spaced_runs(),
        "runs keep every space"
    );
    assert_eq!(again["doc"]["content"][1]["type"], "paragraph");
    assert!(
        again["doc"]["content"][1]["content"]
            .as_array()
            .is_none_or(Vec::is_empty)
    );

    let copy = Request::post(&format!("/office/{id}/copy"))
        .json(&json!({"parentId": root, "name": "Spaces copy", "model": again}));
    let (status, body) = server.send(copy).await;
    assert_eq!(status, 201, "{body}");
    let copied = json_of(&body)["id"].as_i64().expect("id");
    assert_eq!(
        model(&mut server, copied).await["doc"]["content"][0]["content"],
        spaced_runs(),
        "a copy keeps them too"
    );
}

pub async fn make_member(server: &Running, name: &str) {
    let made = command(&server.environment)
        .args([
            "user:create",
            name,
            "--display-name",
            name,
            "--password",
            PASSWORD,
        ])
        .status()
        .expect("user:create");
    assert!(made.success());
}

#[tokio::test(flavor = "multi_thread")]
async fn a_file_shared_alone_without_its_folder_obeys_its_own_share() {
    let mut server = setup_root().await;
    make_member(&server, "bob").await;
    let root = root_id(&mut server).await;
    let folder = folder_named(&mut server, root, "Private").await;
    let id = create_office(&mut server, folder, "document", "Alone").await;
    let revision = editor(&mut server, id).await["revision"]
        .as_str()
        .expect("revision")
        .to_owned();
    let mut document = model(&mut server, id).await;
    type_text(&mut document, "bob wrote this");
    let share_id = share_folder(&mut server, id, "bob", "viewer").await;

    sign_in(&mut server, "bob").await;
    assert_eq!(editor(&mut server, id).await["readOnly"]["code"], "viewer");
    assert_eq!(model(&mut server, id).await["kind"], "document");
    let (status, _) = put_model(&mut server, id, &revision, false, &document).await;
    assert_eq!(status, 403, "a viewer of a single file cannot save");

    sign_in(&mut server, "root").await;
    let editor_share = json!({"role": "editor", "expiresAt": null, "password": {"kind": "keep"}});
    let request = Request::new("PUT", &format!("/shares/{share_id}")).json(&editor_share);
    assert_eq!(server.send(request).await.0, 200);
    sign_in(&mut server, "bob").await;
    assert!(editor(&mut server, id).await["readOnly"].is_null());
    let (status, saved) = put_model(&mut server, id, &revision, true, &document).await;
    assert_eq!(status, 200, "an editor of a single file saves: {saved}");
    assert!(
        model(&mut server, id)
            .await
            .to_string()
            .contains("bob wrote this")
    );
    let bobs_root = root_id(&mut server).await;
    let copy = Request::post(&format!("/office/{id}/copy"))
        .json(&json!({"parentId": bobs_root, "name": "Bobs copy", "model": null}));
    assert_eq!(
        server.send(copy).await.0,
        201,
        "and may copy it into his own files"
    );
}

pub fn corpus_files(extension: &str) -> Vec<(String, Vec<u8>)> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../crates/office/tests/corpus")
        .join(extension);
    let mut files: Vec<_> = std::fs::read_dir(root)
        .expect("corpus")
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.extension().and_then(|e| e.to_str()) == Some(extension))
        .map(|path| {
            let name = path
                .file_name()
                .expect("name")
                .to_string_lossy()
                .into_owned();
            (name, std::fs::read(&path).expect("read"))
        })
        .collect();
    files.sort();
    files
}

pub fn package_parts(bytes: &[u8]) -> Vec<(String, Vec<u8>)> {
    let limits = acloud_office::Limits::STANDARD;
    let mut package = acloud_office::Package::open(bytes.to_vec(), limits).expect("package");
    let mut names = package.names();
    names.sort();
    names
        .into_iter()
        .map(|name| {
            let part = package.read(&name).expect("part");
            (name, part)
        })
        .collect()
}

fn edit_first_text(node: &mut Value, marker: &str) -> Option<String> {
    if node["type"] == "text" && node["text"].as_str().is_some_and(|t| t.len() > 2) {
        let old = node["text"].as_str().expect("text").to_owned();
        node["text"] = json!(format!("{old}{marker}"));
        return Some(old);
    }
    node["content"]
        .as_array_mut()?
        .iter_mut()
        .find_map(|child| edit_first_text(child, marker))
}

pub async fn download(server: &mut Running, id: i64) -> Vec<u8> {
    let reply = server
        .send_reply(Request::get(&format!("/files/{id}/content")))
        .await;
    assert_eq!(reply.status, 200);
    reply.bytes
}

#[tokio::test(flavor = "multi_thread")]
async fn every_document_of_the_corpus_survives_open_edit_save_and_download_over_http() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let marker = "QQEDITEDQQ";
    let mut edited = 0;
    for (name, original) in corpus_files("docx") {
        let id = upload(&mut server, root, &name, original.clone()).await;
        let page = editor(&mut server, id).await;
        assert!(page["readOnly"].is_null(), "{name}: {}", page["readOnly"]);
        let mut document = model(&mut server, id).await;
        let revision = page["revision"].as_str().expect("revision").to_owned();
        let (status, saved) = put_model(&mut server, id, &revision, true, &document).await;
        assert_eq!(status, 200, "{name}: {saved}");
        let unchanged = package_parts(&download(&mut server, id).await);
        assert_eq!(
            unchanged,
            package_parts(&original),
            "{name}: an unchanged save changed bytes"
        );

        let Some(old) = edit_first_text(&mut document["doc"], marker) else {
            continue;
        };
        let revision = saved["revision"].as_str().expect("revision").to_owned();
        let (status, saved) = put_model(&mut server, id, &revision, false, &document).await;
        assert_eq!(status, 200, "{name}: {saved}");
        let after = package_parts(&download(&mut server, id).await);
        let before = package_parts(&original);
        assert_eq!(after.len(), before.len(), "{name}");
        for ((part, a), (_, b)) in before.iter().zip(&after) {
            if part == "word/document.xml" {
                let text = String::from_utf8(b.clone()).expect("utf8");
                assert!(text.contains(marker), "{name}: the edit is missing");
                let reverted = text.replace(&format!("{old}{marker}"), &old);
                let original_xml = std::str::from_utf8(a).expect("utf8");
                assert!(
                    acloud_office::semantic_eq(original_xml, &reverted),
                    "{name}: more than the text changed"
                );
            } else {
                assert_eq!(a, b, "{name}: {part} changed");
            }
        }
        edited += 1;
    }
    assert!(edited > 15, "only {edited} documents were edited");
}
