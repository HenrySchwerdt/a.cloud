use super::*;

fn zip_bomb() -> Vec<u8> {
    let mut writer = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    let deflated = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated);
    writer
        .start_file("[Content_Types].xml", deflated)
        .expect("start");
    writer.write_all(b"<Types/>").expect("write");
    writer
        .start_file("word/document.xml", deflated)
        .expect("start");
    let block = vec![b' '; 1024 * 1024];
    for _ in 0..120 {
        writer.write_all(&block).expect("write");
    }
    writer.finish().expect("finish").into_inner()
}

#[tokio::test(flavor = "multi_thread")]
async fn hostile_and_protected_files_open_read_only_and_never_save() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;

    let bomb = upload(&mut server, root, "bomb.docx", zip_bomb()).await;
    let page = editor(&mut server, bomb).await;
    assert_eq!(page["readOnly"]["code"], "too_large");
    let (status, _) = server
        .send(Request::get(&format!("/office/{bomb}/model")))
        .await;
    assert_eq!(status, 422);
    let spare = create_office(&mut server, root, "document", "Spare").await;
    let attempt = model(&mut server, spare).await;
    let (status, _) = put_model(
        &mut server,
        bomb,
        page["revision"].as_str().expect("revision"),
        false,
        &attempt,
    )
    .await;
    assert_eq!(status, 403);

    let garbage = upload(
        &mut server,
        root,
        "garbage.docx",
        b"not a zip at all".to_vec(),
    )
    .await;
    assert_eq!(
        editor(&mut server, garbage).await["readOnly"]["code"],
        "cannot_keep"
    );

    let with_image = upload(
        &mut server,
        root,
        "pictures.docx",
        corpus("docx/having-images.docx"),
    )
    .await;
    let image = Request::get(&format!(
        "/office/{with_image}/media?part=word/media/image1.png"
    ));
    let reply = server.send_reply(image).await;
    assert_eq!(reply.status, 200);
    assert_eq!(reply.header("content-type"), Some("image/png"));
    assert_eq!(reply.header("x-content-type-options"), Some("nosniff"));
    assert!(reply.bytes.starts_with(b"\x89PNG"));
    for part in [
        "word/document.xml",
        "word/media/image1.svg",
        "../../etc/passwd",
    ] {
        let (status, _) = server
            .send(Request::get(&format!(
                "/office/{with_image}/media?part={part}"
            )))
            .await;
        assert_eq!(status, 404, "{part}");
    }
}

fn macro_enabled(name: &str) -> Vec<u8> {
    let mut package = acloud_office::Package::open(corpus(name), acloud_office::Limits::STANDARD)
        .expect("package");
    package
        .set("word/vbaProject.bin", b"fake macro bytes".to_vec())
        .expect("set");
    package.write().expect("write")
}

async fn make_member(server: &Running, name: &str) {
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
async fn strangers_revoked_shares_locks_quota_and_macros_are_all_refused() {
    let mut server = setup_root().await;
    make_member(&server, "bob").await;
    make_member(&server, "carol").await;
    let root = root_id(&mut server).await;
    let folder = folder_named(&mut server, root, "Team").await;
    let id = create_office(&mut server, folder, "document", "Minutes").await;
    let mut document = model(&mut server, id).await;
    type_text(&mut document, "edited by bob");
    let opened = editor(&mut server, id).await;
    let revision = opened["revision"].as_str().expect("revision").to_owned();

    let share_id = share_folder(&mut server, folder, "bob", "editor").await;

    sign_in(&mut server, "carol").await;
    for path in [
        format!("/office/{id}"),
        format!("/office/{id}/model"),
        format!("/office/{id}/media?part=word/media/image1.png"),
    ] {
        assert_eq!(
            server.send(Request::get(&path)).await.0,
            404,
            "a stranger gets nothing from {path}"
        );
    }
    let (status, _) = put_model(&mut server, id, &revision, false, &document).await;
    assert_eq!(status, 404);
    let copy = Request::post(&format!("/office/{id}/copy"))
        .json(&json!({"parentId": 1, "name": "stolen", "model": null}));
    assert_eq!(server.send(copy).await.0, 404);

    sign_in(&mut server, "root").await;
    set_root_quota(&mut server, Some(1)).await;
    sign_in(&mut server, "bob").await;
    let (status, refused) = put_model(&mut server, id, &revision, false, &document).await;
    assert_eq!(status, 507, "over quota: {refused}");
    sign_in(&mut server, "root").await;
    set_root_quota(&mut server, None).await;

    lock_minutes(&mut server).await;
    sign_in(&mut server, "bob").await;
    assert_eq!(editor(&mut server, id).await["readOnly"]["code"], "locked");
    let (status, _) = put_model(&mut server, id, &revision, false, &document).await;
    assert_eq!(
        status, 423,
        "a locked file cannot be saved by somebody else"
    );

    sign_in(&mut server, "root").await;
    assert_eq!(
        server
            .send(Request::new("DELETE", &format!("/shares/{share_id}")))
            .await
            .0,
        204
    );
    sign_in(&mut server, "bob").await;
    assert_eq!(
        server.send(Request::get(&format!("/office/{id}"))).await.0,
        404,
        "a revoked share ends access"
    );
    let (status, _) = put_model(&mut server, id, &revision, false, &document).await;
    assert_eq!(status, 404);
}

#[tokio::test(flavor = "multi_thread")]
async fn a_macro_in_a_file_that_is_not_macro_enabled_is_kept_untouched() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let macros = upload(
        &mut server,
        root,
        "renamed.docx",
        macro_enabled("docx/doc-default.docx"),
    )
    .await;
    let page = editor(&mut server, macros).await;
    assert_eq!(
        page["readOnly"]["code"], "cannot_keep",
        "a macro in a file that is not macro-enabled stays untouched"
    );
    let honest = upload(
        &mut server,
        root,
        "honest.docm",
        macro_enabled("docx/doc-default.docx"),
    )
    .await;
    assert!(
        editor(&mut server, honest).await["readOnly"].is_null(),
        "a real .docm stays editable and keeps its macro"
    );
    let mut changed = model(&mut server, honest).await;
    type_text(&mut changed, "macro document edited");
    let honest_revision = editor(&mut server, honest).await["revision"]
        .as_str()
        .expect("revision")
        .to_owned();
    let (status, _) = put_model(&mut server, honest, &honest_revision, true, &changed).await;
    assert_eq!(status, 200);
    let (_, bytes) = server
        .send(Request::get(&format!("/files/{honest}/content")))
        .await;
    assert!(
        bytes.contains("vbaProject"),
        "the macro part is still in the saved file"
    );
}
