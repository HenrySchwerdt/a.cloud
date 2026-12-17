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
}
