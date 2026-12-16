#![expect(dead_code, clippy::expect_used)]

mod support;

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

fn person(name: &str, email: &str) -> Value {
    json!({
        "fields": {
            "fullName": name, "prefix": "", "givenName": "", "middleName": "", "familyName": "", "suffix": "",
            "nickname": "", "organization": "", "jobTitle": "",
            "emails": [{ "label": "work", "value": email }], "phones": [], "addresses": [], "urls": [],
            "birthday": null, "notes": "", "labels": ["Team"]
        }
    })
}

async fn create(app: &Application, session: &TestResponse, body: Value) -> Value {
    let created = app
        .post("/contacts/books/contacts/cards")
        .with_cookies_from(session)
        .json(body)
        .await;
    created.assert_created();
    created.json()["changes"][0]["after"].clone()
}

#[laravel::test(app = support::app)]
async fn the_page_carries_the_list_the_counts_the_card_and_the_duplicates_as_props(
    app: Application,
) {
    support::member(&app, "alice", false).await;
    let alice = sign_in(&app, "alice").await;
    let eva = create(&app, &alice, person("Eva Berg", "eva@example.org")).await;
    create(&app, &alice, person("Eva  Berg", "eva@example.org")).await;
    create(&app, &alice, person("Hugo Moser", "hugo@example.org")).await;
    let uid = eva["uid"].as_str().expect("uid").to_owned();

    let page = app
        .get("/contacts?q=hugo")
        .with_cookies_from(&alice)
        .await
        .assert_inertia();
    page.component("contacts/Contacts")
        .equals("list.total", 1)
        .equals("list.contacts.0.fullName", "Hugo Moser")
        .equals("counts.total", 3)
        .equals("counts.labels.0", json!({ "name": "Team", "count": 3 }))
        .equals("contact", Value::Null)
        .has_count("duplicates", 0);
    page.reload_only(&["counts"])
        .await
        .equals("counts.total", 3)
        .missing("list");

    app.get(format!("/contacts?book=contacts&uid={uid}"))
        .with_cookies_from(&alice)
        .await
        .assert_inertia()
        .equals("contact.fullName", "Eva Berg")
        .equals("list", Value::Null);
    app.get("/contacts?book=contacts&uid=missing")
        .with_cookies_from(&alice)
        .await
        .assert_inertia()
        .equals("contact", Value::Null);
    app.get("/contacts?mode=merge")
        .with_cookies_from(&alice)
        .await
        .assert_inertia()
        .has_count("duplicates", 1)
        .has_count("duplicates.0.members", 2)
        .equals("duplicates.0.book", "contacts");
    app.get("/contacts?label=Team&offset=2")
        .with_cookies_from(&alice)
        .await
        .assert_inertia()
        .equals("list.total", 3)
        .has_count("list.contacts", 1);
}
