use super::replay::{replay_url, revision, world};
use super::*;

fn pdf() -> Vec<u8> {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    std::fs::read(root.join("tests/fixtures/pdf/form.pdf")).expect("generated pdf fixture")
}

fn note_op(id: &str, x: u32, text: &str) -> Value {
    json!({
        "clientOpId": id, "baseSeq": 0, "command": "annot.note",
        "params": {"page": 0, "x": x, "y": 120, "text": text, "time": 1_700_000_000}
    })
}

fn contains(bytes: &[u8], needle: &str) -> bool {
    bytes
        .windows(needle.len())
        .any(|window| window == needle.as_bytes())
}

#[tokio::test(flavor = "multi_thread")]
async fn a_pdf_checkpoint_replays_both_authors_notes_as_an_incremental_update() {
    let mut w = world("form.pdf", pdf()).await;
    share(&mut w.server, w.folder, "bob", "editor").await;
    let file = w.file;
    let original = w
        .server
        .send_reply(Request::get(&format!("/files/{file}/content")))
        .await
        .bytes;
    let (_, root_hello) = open_at(&mut w.server, file).await;
    let epoch = root_hello["epoch"].as_i64().expect("epoch");
    let root_conn = root_hello["you"]["connection"]
        .as_str()
        .expect("conn")
        .to_owned();
    let first = [note_op("r1", 300, "alpha-note")];
    assert_eq!(
        post_ops(&mut w.server, file, &root_conn, epoch, &first)
            .await
            .0,
        200
    );
    sign_in(&mut w.server, "bob").await;
    let (_, bob_hello) = open_at(&mut w.server, file).await;
    let bob_conn = bob_hello["you"]["connection"]
        .as_str()
        .expect("conn")
        .to_owned();
    let second = [note_op("b1", 400, "beta-note")];
    assert_eq!(
        post_ops(&mut w.server, file, &bob_conn, epoch, &second)
            .await
            .0,
        200
    );
    let revision = revision(&mut w.server, file).await;
    let (status, stored) = w
        .server
        .send(Request::post(&replay_url(file, epoch, 2, &revision)))
        .await;
    assert_eq!(status, 200, "{stored}");
    let saved = w
        .server
        .send_reply(Request::get(&format!("/files/{file}/content")))
        .await
        .bytes;
    assert!(saved.starts_with(b"%PDF-"));
    assert!(
        saved.starts_with(&original),
        "the original bytes stay in front"
    );
    assert!(contains(&saved, "alpha-note") && contains(&saved, "beta-note"));
}
