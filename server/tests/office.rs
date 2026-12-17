#![expect(dead_code, clippy::expect_used, clippy::panic)]

#[path = "binary_http/client.rs"]
mod client;
#[path = "binary_http/running.rs"]
mod running;
mod support;

use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Once;

use client::Request;
use running::{PASSWORD, Running, command};
use serde_json::{Value, json};

fn corpus(name: &str) -> Vec<u8> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../crates/office/tests/corpus");
    std::fs::read(root.join(name)).expect("corpus file")
}

fn office_binary() -> PathBuf {
    static BUILD: Once = Once::new();
    let beside = PathBuf::from(env!("CARGO_BIN_EXE_acloud")).with_file_name("acloud-office");
    BUILD.call_once(|| {
        let cargo = std::env::var("CARGO").unwrap_or_else(|_| "cargo".to_owned());
        let status = std::process::Command::new(cargo)
            .args(["build", "--quiet", "-p", "acloud-office"])
            .current_dir(env!("CARGO_MANIFEST_DIR"))
            .status()
            .expect("build the converter");
        assert!(status.success());
    });
    beside
}

fn page_props(html: &str) -> Value {
    let marker = "<script data-page=\"app\" type=\"application/json\">";
    let start = html.find(marker).expect("an inertia page") + marker.len();
    let end = html[start..]
        .find("</script>")
        .expect("end of the page data")
        + start;
    let json = html[start..end]
        .replace("\\u0022", "\"")
        .replace("\\u003C", "<")
        .replace("\\u003E", ">")
        .replace("\\u0026", "&");
    serde_json::from_str::<Value>(&json).expect("page json")["props"].clone()
}

fn json_of(body: &str) -> Value {
    serde_json::from_str(body).expect("json")
}

async fn start() -> Running {
    Running::start_with(&[(
        "OFFICE_BINARY",
        office_binary().to_string_lossy().into_owned(),
    )])
    .await
}

async fn sign_in(server: &mut Running, login: &str) {
    server.cookies.clear();
    let request = Request::post("/login").json(&json!({"login": login, "password": PASSWORD}));
    assert_eq!(server.send(request).await.0, 302, "sign in as {login}");
}

async fn setup_root() -> Running {
    let mut server = start().await;
    let setup = Request::post("/setup")
        .json(&json!({"username": "root", "displayName": "Root", "password": PASSWORD}));
    assert_eq!(server.send(setup).await.0, 302);
    sign_in(&mut server, "root").await;
    server
}

async fn folder_named(server: &mut Running, parent: i64, name: &str) -> i64 {
    let (status, _) = server
        .send(Request::post("/files/folders").json(&json!({"parentId": parent, "name": name})))
        .await;
    assert_eq!(status, 302);
    let (_, html) = server.send(Request::get("/files")).await;
    page_props(&html)["entries"]["data"]
        .as_array()
        .expect("entries")
        .iter()
        .find(|entry| entry["name"] == name)
        .expect("folder")["id"]
        .as_i64()
        .expect("id")
}

async fn share_folder(server: &mut Running, folder: i64, login: &str, role: &str) -> i64 {
    let (status, body) = server
        .send(
            Request::get(&format!("/share-targets?q={login}")).header("accept", "application/json"),
        )
        .await;
    assert_eq!(status, 200, "{body}");
    let user = json_of(&body)["people"][0]["id"].as_i64().expect("user");
    let share = json!({"grantee": {"kind": "user", "id": user}, "role": role, "expiresAt": null, "password": null});
    let (status, body) = server
        .send(Request::post(&format!("/files/{folder}/shares")).json(&share))
        .await;
    assert_eq!(status, 201, "{body}");
    json_of(&body)["id"].as_i64().expect("share")
}

async fn lock_minutes(server: &mut Running) {
    let (_, body) = server
        .send(Request::post("/account/apps").json(&json!({"name": "lock"})))
        .await;
    let secret = json_of(&body)["secret"]
        .as_str()
        .expect("secret")
        .to_owned();
    let lock = Request::new("LOCK", "/remote.php/dav/files/root/Team/Minutes.docx")
        .header("authorization", running::basic("root", &secret))
        .header("content-type", "application/xml")
        .header("timeout", "Second-600")
        .body("<?xml version=\"1.0\"?><d:lockinfo xmlns:d=\"DAV:\"><d:lockscope><d:exclusive/></d:lockscope><d:locktype><d:write/></d:locktype><d:owner>root</d:owner></d:lockinfo>");
    assert_eq!(server.send(lock).await.0, 200);
}

async fn set_root_quota(server: &mut Running, quota: Option<i64>) {
    let request = Request::new("PUT", "/admin/users/1").json(&json!({
        "displayName": "Root", "email": null, "isAdmin": true,
        "isDisabled": false, "quotaBytes": quota
    }));
    assert_eq!(server.send(request).await.0, 302);
}

async fn root_id(server: &mut Running) -> i64 {
    let (status, html) = server.send(Request::get("/files")).await;
    assert_eq!(status, 200);
    page_props(&html)["folder"]["id"].as_i64().expect("root id")
}

async fn upload(server: &mut Running, parent: i64, name: &str, bytes: Vec<u8>) -> i64 {
    let request = Request::new("PUT", &format!("/files?parentId={parent}&name={name}"))
        .header("content-type", "application/octet-stream")
        .header("accept", "application/json")
        .bytes(bytes);
    let (status, body) = server.send(request).await;
    assert_eq!(status, 201, "{body}");
    json_of(&body)["id"].as_i64().expect("id")
}

async fn create_office(server: &mut Running, parent: i64, kind: &str, name: &str) -> i64 {
    let request =
        Request::post("/office").json(&json!({"parentId": parent, "kind": kind, "name": name}));
    let reply = server.send_reply(request).await;
    assert_eq!(reply.status, 302, "{}", reply.body);
    let location = reply.header("location").expect("redirect").to_owned();
    location
        .rsplit('/')
        .next()
        .expect("id")
        .parse()
        .expect("number")
}

async fn editor(server: &mut Running, id: i64) -> Value {
    let (status, html) = server.send(Request::get(&format!("/office/{id}"))).await;
    assert_eq!(status, 200);
    page_props(&html)["editor"].clone()
}

async fn model(server: &mut Running, id: i64) -> Value {
    let reply = server
        .send_reply(Request::get(&format!("/office/{id}/model")))
        .await;
    assert_eq!(reply.status, 200, "{}", reply.body);
    assert_eq!(reply.header("content-type"), Some("application/json"));
    json_of(&reply.body)
}

async fn put_model(
    server: &mut Running,
    id: i64,
    revision: &str,
    is_checkpoint: bool,
    model: &Value,
) -> (u16, Value) {
    let request = Request::new("PUT", &format!("/office/{id}"))
        .json(&json!({"revision": revision, "isCheckpoint": is_checkpoint, "model": model}));
    let (status, body) = server.send(request).await;
    (status, json_of(&body))
}

async fn versions(server: &mut Running, id: i64) -> usize {
    let (status, body) = server
        .send(Request::get(&format!("/files/{id}/versions")).header("accept", "application/json"))
        .await;
    assert_eq!(status, 200);
    json_of(&body).as_array().expect("list").len()
}

fn type_text(model: &mut Value, text: &str) {
    let content = &mut model["doc"]["content"][0]["content"];
    *content = json!([{"type": "text", "text": text}]);
}

#[tokio::test(flavor = "multi_thread")]
async fn a_document_opens_saves_versions_and_refuses_stale_saves() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let id = create_office(&mut server, root, "document", "Plan").await;

    let first = editor(&mut server, id).await;
    assert_eq!(first["file"]["name"], "Plan.docx");
    assert_eq!(first["kind"], "document");
    assert_eq!(first["permission"], "edit");
    assert!(first["readOnly"].is_null());
    assert!(
        first.get("model").is_none(),
        "the model is not part of the page"
    );
    let mut document = model(&mut server, id).await;
    assert_eq!(document["kind"], "document");

    type_text(&mut document, "First change");
    let revision = first["revision"].as_str().expect("revision").to_owned();
    let (status, saved) = put_model(&mut server, id, &revision, true, &document).await;
    assert_eq!(status, 200, "{saved}");
    assert_ne!(saved["revision"], first["revision"]);
    assert_eq!(
        versions(&mut server, id).await,
        1,
        "a checkpoint keeps the version from before"
    );

    let mut latest = saved["revision"].as_str().expect("revision").to_owned();
    for text in ["typing a", "typing ab", "typing abc"] {
        type_text(&mut document, text);
        let (status, again) = put_model(&mut server, id, &latest, false, &document).await;
        assert_eq!(status, 200);
        latest = again["revision"].as_str().expect("revision").to_owned();
    }
    assert_eq!(
        versions(&mut server, id).await,
        1,
        "autosaves do not add versions"
    );
    type_text(&mut document, "ten minutes later");
    let (status, checkpoint) = put_model(&mut server, id, &latest, true, &document).await;
    assert_eq!(status, 200);
    assert_eq!(versions(&mut server, id).await, 2);

    let (status, stale) = put_model(&mut server, id, &revision, false, &document).await;
    assert_eq!(status, 409);
    assert_eq!(stale["code"], "revision_conflict");

    let reread = model(&mut server, id).await;
    assert!(reread.to_string().contains("ten minutes later"));
    let current = checkpoint["revision"]
        .as_str()
        .expect("revision")
        .to_owned();
    assert_eq!(editor(&mut server, id).await["revision"], current.as_str());
    let cached = server
        .send_reply(
            Request::get(&format!("/office/{id}/model"))
                .header("if-none-match", format!("\"{current}\"")),
        )
        .await;
    assert_eq!(cached.status, 304);
}

#[tokio::test(flavor = "multi_thread")]
async fn shares_decide_who_may_save_and_unknown_references_save_nothing() {
    let mut server = setup_root().await;
    let made = command(&server.environment)
        .args([
            "user:create",
            "bob",
            "--display-name",
            "Bob",
            "--password",
            PASSWORD,
        ])
        .status()
        .expect("user:create");
    assert!(made.success());
    sign_in(&mut server, "root").await;
    let root = root_id(&mut server).await;
    let folder = folder_named(&mut server, root, "Shared").await;
    let id = create_office(&mut server, folder, "document", "Minutes").await;
    let share_id = share_folder(&mut server, folder, "bob", "viewer").await;
    let own = editor(&mut server, id).await;
    let mut document = model(&mut server, id).await;

    sign_in(&mut server, "bob").await;
    let viewing = editor(&mut server, id).await;
    assert_eq!(viewing["permission"], "view");
    assert_eq!(viewing["readOnly"]["code"], "viewer");
    type_text(&mut document, "bob tries");
    let (status, _) = put_model(
        &mut server,
        id,
        own["revision"].as_str().expect("revision"),
        false,
        &document,
    )
    .await;
    assert_eq!(status, 403, "viewers cannot save");

    sign_in(&mut server, "root").await;
    let editor_share = json!({"role": "editor", "expiresAt": null, "password": {"kind": "keep"}});
    let (status, _) = server
        .send(Request::new("PUT", &format!("/shares/{share_id}")).json(&editor_share))
        .await;
    assert_eq!(status, 200);
    sign_in(&mut server, "bob").await;
    assert_eq!(editor(&mut server, id).await["permission"], "edit");
    let (status, saved) = put_model(
        &mut server,
        id,
        own["revision"].as_str().expect("revision"),
        true,
        &document,
    )
    .await;
    assert_eq!(status, 200, "{saved}");

    reject_forged_reference(&mut server, id, document).await;
}

async fn reject_forged_reference(server: &mut Running, id: i64, mut document: Value) {
    let forged =
        json!({"type": "opaqueBlock", "attrs": {"id": "n_1", "label": "x", "ref": "x9999"}});
    document["doc"]["content"]
        .as_array_mut()
        .expect("blocks")
        .push(forged);
    let before = editor(server, id).await["revision"].clone();
    let (status, _) = put_model(
        server,
        id,
        before.as_str().expect("revision"),
        false,
        &document,
    )
    .await;
    assert_eq!(status, 422, "an unknown opaque reference is refused");
    assert_eq!(
        editor(server, id).await["revision"],
        before,
        "and nothing was saved"
    );
}

#[path = "office/bytes.rs"]
mod bytes;
#[path = "office/corpus.rs"]
mod corpus;
#[path = "office/saves.rs"]
mod saves;
#[path = "office/security.rs"]
mod security;
#[path = "office/sheets.rs"]
mod sheets;
#[path = "office/slides.rs"]
mod slides;

#[tokio::test(flavor = "multi_thread")]
async fn a_document_without_a_folder_is_created_in_the_root() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let request =
        Request::post("/office").json(&json!({"kind": "document", "name": "From the shell"}));
    let reply = server.send_reply(request).await;
    assert_eq!(reply.status, 302, "{}", reply.body);
    let id: i64 = reply
        .header("location")
        .expect("redirect")
        .rsplit('/')
        .next()
        .expect("id")
        .parse()
        .expect("number");

    let opened = editor(&mut server, id).await;
    assert_eq!(opened["file"]["name"], "From the shell.docx");
    let (status, body) = server
        .send(Request::get(&format!("/files/folders/{root}")))
        .await;
    assert_eq!(status, 200);
    assert!(body.contains("From the shell.docx"));
}
