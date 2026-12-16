#![expect(dead_code, clippy::expect_used)]

mod support;

use acloud_core::Cloud;
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;
use serde_json::{Value, json};

async fn sign_in(app: &Application, login: &str) -> TestResponse {
    let response = app
        .post("/login")
        .form([("login", login), ("password", support::PASSWORD)])
        .await;
    response.assert_authenticated();
    response
}

async fn planning_file(app: &Application, user: i64) {
    let cloud = app.resolve::<Cloud>().await;
    let root = cloud.files.root(user).await.expect("root");
    let stream = futures_util::stream::iter([Ok::<_, std::io::Error>(bytes::Bytes::from("x"))]);
    let blob = cloud.files.blobs().store(stream, None).await.expect("blob");
    cloud
        .files
        .put(
            user,
            acloud_core::files::Put::new(root.node.id, "Planung 2026.txt", blob),
        )
        .await
        .expect("file");
}

fn event(title: &str, privacy: &str) -> Value {
    json!({
        "calendarId": "personal",
        "fields": {
            "title": title, "description": "", "location": "Berlin", "start": "2026-06-02T09:00:00", "timeZone": "Europe/Berlin",
            "duration": "PT1H", "showWithoutTime": false, "status": "confirmed", "freeBusyStatus": "busy", "privacy": privacy,
            "color": null, "participants": {}, "links": {}, "alerts": [],
            "kind": "event", "bufferBefore": 0, "bufferAfter": 0
        },
        "recurrenceRules": []
    })
}

#[laravel::test(app = support::app)]
async fn one_search_answers_files_people_and_events_for_the_signed_in_person(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    support::member(&app, "bob", false).await;
    planning_file(&app, alice.user.id).await;
    let session = sign_in(&app, "alice").await;
    app.post("/calendar/events")
        .with_cookies_from(&session)
        .json(event("Planung Quartal", "public"))
        .await
        .assert_created();
    app.post("/calendar/events")
        .with_cookies_from(&session)
        .json(event("Planung geheim", "private"))
        .await
        .assert_created();

    let answer = app
        .get("/search?q=planung")
        .with_cookies_from(&session)
        .await;
    answer.assert_ok();
    let found = answer.json();
    assert_eq!(found["files"].as_array().expect("files").len(), 1);
    assert_eq!(found["events"].as_array().expect("events").len(), 2);
    assert_eq!(found["people"], json!([]));
    assert_eq!(found["late"], json!([]));

    people_and_limits(&app, &session).await;
}

async fn people_and_limits(app: &Application, session: &TestResponse) {
    let people = app
        .get("/search?q=bob")
        .with_cookies_from(session)
        .await
        .json();
    assert_eq!(people["people"][0]["username"], "bob");
    assert_eq!(people["files"], json!([]));

    let empty = app
        .get("/search?q=")
        .with_cookies_from(session)
        .await
        .json();
    assert_eq!(empty["events"], json!([]));
    app.get("/search?q=planung")
        .header("accept", "application/json")
        .await
        .assert_status(401);
}

#[laravel::test(app = support::app)]
async fn the_calendar_search_names_the_occurrence_and_never_shows_a_strangers_events(
    app: Application,
) {
    support::member(&app, "alice", false).await;
    support::member(&app, "bob", false).await;
    let alice = sign_in(&app, "alice").await;
    let bob = sign_in(&app, "bob").await;
    app.post("/calendar/events")
        .with_cookies_from(&alice)
        .json(event("Planung Quartal", "public"))
        .await
        .assert_created();

    let mine = app
        .get("/calendar/search?q=berlin&limit=5")
        .with_cookies_from(&alice)
        .await;
    mine.assert_ok();
    let hits = mine.json()["hits"].clone();
    assert_eq!(hits.as_array().expect("hits").len(), 1);
    assert_eq!(hits[0]["event"]["title"], "Planung Quartal");
    assert!(hits[0]["isPast"].is_boolean());
    assert!(hits[0]["occurrence"]["startMs"].is_i64());

    let theirs = app
        .get("/calendar/search?q=planung")
        .with_cookies_from(&bob)
        .await
        .json();
    assert_eq!(theirs["hits"], json!([]));
}
