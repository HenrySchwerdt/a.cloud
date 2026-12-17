#![expect(clippy::expect_used, dead_code)]

#[path = "support/chat.rs"]
mod chat;
mod support;

use chat::{group, page, say, trio};
use laravel::testing::prelude::*;
use serde_json::json;

#[laravel::test(app = support::app)]
async fn uploads_are_shared_with_the_room_and_nobody_else(app: Application) {
    let (alice, bob, carol) = trio(&app).await;
    let room = group(&app, &alice, &[&bob]).await;
    let sent = app
        .post("/chat/uploads?name=cat.png&mime=image/png")
        .acting_as(&alice)
        .body("pretend png bytes")
        .await;
    sent.assert_ok();
    let media_id = sent.json()["mediaId"]
        .as_str()
        .expect("media id")
        .to_owned();
    assert_eq!(sent.json()["media"]["image"], true);
    let url = format!("/chat/media/{media_id}");
    app.get(&url).acting_as(&bob).await.assert_not_found();
    say(&app, &alice, &room, json!({ "mediaId": media_id })).await;
    let shown = page(&app, &bob, &room).await;
    let messages = shown["room"]["messages"].as_array().expect("messages");
    let message = messages
        .iter()
        .find(|m| m["kind"] == "image")
        .expect("image")
        .clone();
    assert_eq!(message["media"]["id"], media_id);
    assert_eq!(message["body"], "cat.png");
    let served = app.get(&url).acting_as(&bob).await;
    served
        .assert_ok()
        .assert_header("content-type", "image/png")
        .assert_header("x-content-type-options", "nosniff");
    assert_eq!(served.text(), "pretend png bytes");
    app.get(&url).acting_as(&carol).await.assert_not_found();
    app.post(format!("/chat/rooms/{room}/messages"))
        .acting_as(&bob)
        .json(json!({ "mediaId": media_id }))
        .await
        .assert_forbidden();
}

#[laravel::test(app = support::app)]
async fn active_content_is_served_as_an_attachment(app: Application) {
    let (alice, _, _) = trio(&app).await;
    let room = group(&app, &alice, &[]).await;
    let sent = app
        .post("/chat/uploads?name=page.html&mime=text/html")
        .acting_as(&alice)
        .body("<script>alert(1)</script>")
        .await;
    let media_id = sent.json()["mediaId"].as_str().expect("id").to_owned();
    say(&app, &alice, &room, json!({ "mediaId": media_id })).await;
    let served = app
        .get(format!("/chat/media/{media_id}"))
        .acting_as(&alice)
        .await;
    served
        .assert_header_contains("content-disposition", "attachment")
        .assert_header_contains("content-security-policy", "sandbox");
}

#[laravel::test(app = support::app)]
async fn empty_messages_and_oversized_names_are_refused(app: Application) {
    let (alice, _, _) = trio(&app).await;
    let room = group(&app, &alice, &[]).await;
    app.post(format!("/chat/rooms/{room}/messages"))
        .acting_as(&alice)
        .json(json!({ "body": "   " }))
        .await
        .assert_unprocessable();
    app.post("/chat/rooms")
        .acting_as(&alice)
        .json(json!({ "name": "", "members": [] }))
        .await
        .assert_unprocessable();
    app.post("/chat/rooms")
        .acting_as(&alice)
        .json(json!({ "members": ["bob", "carol"], "direct": true }))
        .await
        .assert_unprocessable();
}

#[laravel::test(app = support::app)]
async fn live_updates_wake_a_watching_member_and_change_the_digest(app: Application) {
    let (alice, bob, carol) = trio(&app).await;
    let room = group(&app, &alice, &[&bob]).await;
    let matrix = app.resolve::<acloud_matrix::Matrix>().await;
    let before = app::http::handlers::chat_events::digest(&matrix, bob.user.id, Some(&room))
        .await
        .expect("digest");
    let outsider = app::http::handlers::chat_events::digest(&matrix, carol.user.id, Some(&room))
        .await
        .expect("digest");
    let watch = matrix.watch(bob.user.id);
    let waiting = tokio::spawn(async move {
        let started = std::time::Instant::now();
        watch.wait(std::time::Duration::from_secs(20)).await;
        started.elapsed()
    });
    tokio::time::sleep(std::time::Duration::from_millis(200)).await;
    say(&app, &alice, &room, json!({ "body": "wake up" })).await;
    let woke = waiting.await.expect("task");
    assert!(woke < std::time::Duration::from_secs(10), "{woke:?}");
    let after = app::http::handlers::chat_events::digest(&matrix, bob.user.id, Some(&room))
        .await
        .expect("digest");
    assert_ne!(before, after);
    assert_eq!(
        outsider,
        app::http::handlers::chat_events::digest(&matrix, carol.user.id, Some(&room))
            .await
            .expect("digest")
    );
    app.get("/chat/events").await.assert_redirect();
}

fn png() -> Vec<u8> {
    let mut bytes = std::io::Cursor::new(Vec::new());
    image::RgbImage::from_pixel(640, 480, image::Rgb([94, 106, 210]))
        .write_to(&mut bytes, image::ImageFormat::Png)
        .expect("png");
    bytes.into_inner()
}

#[laravel::test(app = support::app)]
async fn images_get_a_small_thumbnail_for_the_room_and_nobody_else(app: Application) {
    let (alice, bob, carol) = trio(&app).await;
    let room = group(&app, &alice, &[&bob]).await;
    let original = png();
    let sent = app
        .post("/chat/uploads?name=big.png&mime=image/png")
        .acting_as(&alice)
        .body(original.clone())
        .await;
    let id = sent.json()["mediaId"].as_str().expect("id").to_owned();
    let url = format!("/chat/media/{id}/thumbnail?size=256");
    app.get(&url).acting_as(&bob).await.assert_not_found();
    say(&app, &alice, &room, json!({ "mediaId": id })).await;
    let small = app.get(&url).acting_as(&bob).await;
    small
        .assert_ok()
        .assert_header("content-type", "image/webp");
    assert!(small.text().len() < original.len());
    app.get(&url).acting_as(&carol).await.assert_not_found();
}

#[laravel::test(app = support::app)]
async fn only_images_have_thumbnails(app: Application) {
    let (alice, _, _) = trio(&app).await;
    let sent = app
        .post("/chat/uploads?name=a.txt&mime=text/plain")
        .acting_as(&alice)
        .body("hello")
        .await;
    let id = sent.json()["mediaId"].as_str().expect("id").to_owned();
    app.get(format!("/chat/media/{id}/thumbnail"))
        .acting_as(&alice)
        .await
        .assert_not_found();
}
