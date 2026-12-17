use super::*;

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
    let bytes = corpus("docx/lo-report.docx");
    let put = |revision: &str| {
        Request::new(
            "PUT",
            &format!("/office/{id}/bytes?revision={revision}&checkpoint=1"),
        )
        .header("content-type", "application/octet-stream")
        .bytes(bytes.clone())
    };
    let share_id = share_folder(&mut server, id, "bob", "viewer").await;

    sign_in(&mut server, "bob").await;
    assert_eq!(editor(&mut server, id).await["readOnly"]["code"], "viewer");
    let (status, _) = server.send(put(&revision)).await;
    assert_eq!(status, 403, "a viewer of a single file cannot save");

    sign_in(&mut server, "root").await;
    let editor_share = json!({"role": "editor", "expiresAt": null, "password": {"kind": "keep"}});
    let request = Request::new("PUT", &format!("/shares/{share_id}")).json(&editor_share);
    assert_eq!(server.send(request).await.0, 200);
    sign_in(&mut server, "bob").await;
    assert!(editor(&mut server, id).await["readOnly"].is_null());
    let (status, saved) = server.send(put(&revision)).await;
    assert_eq!(status, 200, "an editor of a single file saves: {saved}");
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

pub async fn download(server: &mut Running, id: i64) -> Vec<u8> {
    let reply = server
        .send_reply(Request::get(&format!("/files/{id}/content")))
        .await;
    assert_eq!(reply.status, 200);
    reply.bytes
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
