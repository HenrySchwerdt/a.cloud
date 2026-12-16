use crate::support::{Client, administrator, disable, fast_limits, start_with, token, user, world};
use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

#[sqlx::test(migrations = "../core/migrations")]
async fn au_03_deleting_the_app_token_ends_an_open_session_at_its_next_command(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (id, secret) = token(&w, ann).await;
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut client = Client::login(&server, "ann", &secret).await;
    assert!(client.cmd("NOOP").await.ok());

    w.cloud.tokens.revoke(ann, id).await.unwrap();
    client.write(b"a9 NOOP\r\n").await;

    let line = client.line().await;
    assert!(line.starts_with("* BYE"), "{line}");
    assert!(client.closed().await);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn au_03_revocation_ends_a_session_that_sits_in_idle(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (id, secret) = token(&w, ann).await;
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut client = Client::login(&server, "ann", &secret).await;
    assert!(client.select("INBOX").await.ok());
    client.write(b"i1 IDLE\r\n").await;
    assert!(client.line().await.starts_with('+'));

    w.cloud.tokens.revoke(ann, id).await.unwrap();

    let line = client.line().await;
    assert!(line.starts_with("* BYE"), "{line}");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn au_03_disabling_the_user_ends_the_session(db: PgPool) {
    let w = world(db);
    administrator(&w).await;
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut client = Client::login(&server, "ann", &secret).await;

    disable(&w, ann).await;
    client.write(b"a9 NOOP\r\n").await;

    assert!(client.line().await.starts_with("* BYE"));
}
