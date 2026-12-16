use crate::support::{Client, fast_limits, start_with, token, user, world};
use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

#[sqlx::test(migrations = "../core/migrations")]
async fn im_59_connections_per_address_and_per_account_are_capped(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let limits = acloud_mail::imap::Limits {
        connections_per_ip: 3,
        connections_per_user: 2,
        ..fast_limits()
    };
    let server = start_with(&w, TlsMode::Implicit, limits).await;

    let mut first = Client::login(&server, "ann", &secret).await;
    let mut second = Client::login(&server, "ann", &secret).await;
    let mut third = Client::connect(&server).await;
    let refused = third.cmd(&format!("LOGIN ann {secret}")).await;
    let mut tcp = tokio::net::TcpStream::connect(server.addr).await.unwrap();
    let mut buffer = Vec::new();
    tokio::io::AsyncReadExt::read_to_end(&mut tcp, &mut buffer)
        .await
        .unwrap();

    assert!(
        refused.no() && refused.tagged.contains("LIMIT"),
        "{}",
        refused.tagged
    );
    assert!(
        String::from_utf8_lossy(&buffer).contains("BYE"),
        "{buffer:?}"
    );
    assert!(first.cmd("NOOP").await.ok() && second.cmd("NOOP").await.ok());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn an_unauthenticated_connection_is_dropped_at_the_timeout(db: PgPool) {
    let w = world(db);
    let limits = acloud_mail::imap::Limits {
        unauthenticated_timeout: std::time::Duration::from_millis(300),
        ..fast_limits()
    };
    let server = start_with(&w, TlsMode::Implicit, limits).await;
    let mut client = Client::connect(&server).await;

    let line = client.line().await;

    assert!(line.starts_with("* BYE"), "{line}");
    assert!(client.closed().await);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_15_id_of_a_known_broken_client_changes_no_capability(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut client = Client::login(&server, "ann", &secret).await;
    let before = client.cmd("CAPABILITY").await.text;

    let id = client
        .cmd("ID (\"name\" \"Microsoft Office 365\" \"version\" \"16\")")
        .await;
    let after = client.cmd("CAPABILITY").await.text;

    assert!(
        id.ok() && id.has("* ID (\"name\" \"a.cloud\")"),
        "{}",
        id.text
    );
    assert_eq!(before, after);
    assert!(!after.contains("UIDONLY"));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_57_id_parameters_are_capped(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut client = Client::login(&server, "ann", &secret).await;
    let many: String = (0..31).map(|n| format!("\"k{n}\" \"v\" ")).collect();

    let reply = client.cmd(&format!("ID ({many})")).await;

    assert!(reply.bad(), "{}", reply.tagged);
}
