use std::io::Write;
use std::os::unix::fs::PermissionsExt;

use super::*;

fn spying_converter() -> (PathBuf, PathBuf) {
    let dir = std::env::temp_dir().join(format!("acloud-spy-{}", laravel::str::random(10)));
    std::fs::create_dir_all(&dir).expect("spy directory");
    let log = dir.join("calls.log");
    let script = dir.join("acloud-office");
    let body = format!(
        "#!/bin/sh\necho \"$1 $2\" >> '{}'\nexec '{}' \"$@\"\n",
        log.display(),
        office_binary().display()
    );
    std::fs::write(&script, body).expect("script");
    std::fs::set_permissions(&script, std::fs::Permissions::from_mode(0o755)).expect("mode");
    (script, log)
}

fn calls(log: &Path) -> Vec<String> {
    std::fs::read_to_string(log)
        .unwrap_or_default()
        .lines()
        .map(str::to_owned)
        .collect()
}

fn gzip(bytes: &[u8]) -> Vec<u8> {
    let mut encoder = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::default());
    encoder.write_all(bytes).expect("write");
    encoder.finish().expect("finish")
}

async fn spied_root() -> (Running, PathBuf) {
    let (script, log) = spying_converter();
    let mut server =
        Running::start_with(&[("OFFICE_BINARY", script.to_string_lossy().into_owned())]).await;
    let setup = Request::post("/setup")
        .json(&json!({"username": "root", "displayName": "Root", "password": PASSWORD}));
    assert_eq!(server.send(setup).await.0, 302);
    sign_in(&mut server, "root").await;
    (server, log)
}

#[tokio::test(flavor = "multi_thread")]
async fn a_save_starts_the_converter_once_and_the_next_open_starts_none() {
    let (mut server, log) = spied_root().await;
    let root = root_id(&mut server).await;
    let id = create_office(&mut server, root, "document", "Once").await;
    let first = editor(&mut server, id).await;
    let mut document = model(&mut server, id).await;
    type_text(&mut document, "saved with one conversion");

    let before = calls(&log).len();
    let revision = first["revision"].as_str().expect("revision");
    let (status, saved) = put_model(&mut server, id, revision, false, &document).await;
    assert_eq!(status, 200, "{saved}");
    assert_eq!(
        calls(&log)[before..],
        ["save document"],
        "the save converts once and reuses its own reading of the result"
    );

    let after_save = calls(&log).len();
    let reread = model(&mut server, id).await;
    assert!(reread.to_string().contains("saved with one conversion"));
    assert_eq!(editor(&mut server, id).await["revision"], saved["revision"]);
    assert_eq!(
        calls(&log).len(),
        after_save,
        "opening what was just saved starts nothing"
    );
}

#[tokio::test(flavor = "multi_thread")]
async fn a_gzip_compressed_save_body_is_accepted_like_a_plain_one() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let id = create_office(&mut server, root, "document", "Packed").await;
    let first = editor(&mut server, id).await;
    let mut document = model(&mut server, id).await;
    type_text(&mut document, "sent compressed");
    let body = json!({"revision": first["revision"], "isCheckpoint": false, "model": document});
    let packed = gzip(&serde_json::to_vec(&body).expect("json"));

    let request = Request::new("PUT", &format!("/office/{id}"))
        .header("content-type", "application/json")
        .header("accept", "application/json")
        .header("content-encoding", "gzip")
        .bytes(packed);
    let (status, answer) = server.send(request).await;
    assert_eq!(status, 200, "{answer}");
    assert!(
        model(&mut server, id)
            .await
            .to_string()
            .contains("sent compressed")
    );

    let revision = json_of(&answer)["revision"].clone();
    let broken = Request::new("PUT", &format!("/office/{id}"))
        .header("content-type", "application/json")
        .header("accept", "application/json")
        .header("content-encoding", "gzip")
        .bytes(
            serde_json::to_vec(
                &json!({"revision": revision, "isCheckpoint": false, "model": document}),
            )
            .expect("json"),
        );
    let (status, _) = server.send(broken).await;
    assert_eq!(status, 422, "a gzip header over plain bytes is refused");
    assert_eq!(editor(&mut server, id).await["revision"], revision);
}
