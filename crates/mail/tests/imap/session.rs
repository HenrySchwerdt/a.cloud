use acloud_core::identity::AuditFilter;
use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

use crate::support::{
    Client, PASSWORD, administrator, disable, fast_limits, start, start_with, token, user, world,
};

#[sqlx::test(migrations = "../core/migrations")]
async fn im_21_login_is_refused_before_tls_and_login_is_disabled(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let server = start(&w, TlsMode::StartTls).await;
    let mut client = Client::plain(&server).await;
    let greeting = client.line().await;
    assert!(
        greeting.contains("LOGINDISABLED") && greeting.contains("STARTTLS"),
        "{greeting}"
    );
    assert!(!greeting.contains("AUTH=PLAIN"), "{greeting}");

    let login = client.cmd(&format!("LOGIN ann {secret}")).await;
    let plain = client.cmd("AUTHENTICATE PLAIN").await;

    assert!(
        login.no() && login.tagged.contains("[PRIVACYREQUIRED]"),
        "{}",
        login.tagged
    );
    assert!(
        plain.no() && plain.tagged.contains("[PRIVACYREQUIRED]"),
        "{}",
        plain.tagged
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn starttls_upgrades_and_the_capabilities_change(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let server = start(&w, TlsMode::StartTls).await;
    let mut client = Client::connect_plain(&server).await;

    let started = client.cmd("STARTTLS").await;
    assert!(started.ok());
    client.upgrade().await;
    let caps = client.cmd("CAPABILITY").await;
    let login = client.cmd(&format!("LOGIN ann {secret}")).await;

    assert!(
        caps.has("AUTH=PLAIN") && !caps.has("LOGINDISABLED") && !caps.has("STARTTLS"),
        "{}",
        caps.text
    );
    for wanted in [
        "IMAP4rev2",
        "SASL-IR",
        "ID",
        "ENABLE",
        "IDLE",
        "NAMESPACE",
        "UIDPLUS",
        "MOVE",
        "CONDSTORE",
        "QRESYNC",
        "LITERAL-",
        "SPECIAL-USE",
        "LIST-EXTENDED",
        "LIST-STATUS",
        "ESEARCH",
        "UNSELECT",
        "CHILDREN",
        "APPENDLIMIT=",
        "STATUS=SIZE",
    ] {
        assert!(caps.has(wanted), "missing {wanted}: {}", caps.text);
    }
    assert!(login.ok(), "{}", login.tagged);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_03_starttls_after_login_is_bad_and_no_longer_advertised(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let server = start(&w, TlsMode::StartTls).await;
    let mut client = Client::connect_plain(&server).await;
    assert!(client.cmd("STARTTLS").await.ok());
    client.upgrade().await;
    assert!(client.cmd(&format!("LOGIN ann {secret}")).await.ok());

    let again = client.cmd("STARTTLS").await;
    let caps = client.cmd("CAPABILITY").await;

    assert!(again.bad(), "{}", again.tagged);
    assert!(
        !caps.has("STARTTLS") && !caps.has("AUTH=PLAIN"),
        "{}",
        caps.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_20_commands_pipelined_behind_starttls_never_run(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let server = start(&w, TlsMode::StartTls).await;
    for smuggled in [
        format!("A2 LOGIN ann {secret}\r\n"),
        "A2 LOGIN {1}\r\n".to_owned(),
    ] {
        let mut client = Client::connect_plain(&server).await;
        client
            .write(format!("A1 STARTTLS\r\n{smuggled}").as_bytes())
            .await;
        let first = client.line().await;
        assert!(first.starts_with("A1 OK"), "{first}");
        client.upgrade().await;

        let caps = client.cmd("CAPABILITY").await;

        assert!(caps.ok());
        assert!(!caps.text.contains("A2"), "{}", caps.text);
        assert!(caps.text.starts_with("* CAPABILITY"), "{}", caps.text);
        let status = client.cmd("NAMESPACE").await;
        assert!(status.bad(), "{}", status.tagged);
    }
}

#[sqlx::test(migrations = "../core/migrations")]
async fn au_10_the_account_password_never_works_but_an_app_token_does(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut client = Client::connect(&server).await;

    let password = client.cmd(&format!("LOGIN ann \"{PASSWORD}\"")).await;
    let token_login = client.cmd(&format!("LOGIN ann {secret}")).await;

    assert!(
        password.no() && password.tagged.contains("[AUTHENTICATIONFAILED]"),
        "{}",
        password.tagged
    );
    assert!(token_login.ok(), "{}", token_login.tagged);
    assert!(
        token_login.tagged.contains("CAPABILITY"),
        "{}",
        token_login.tagged
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_19d_a_wrong_token_gets_a_tagged_no_and_bye_after_three_failures(db: PgPool) {
    let w = world(db);
    user(&w, "ann").await;
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut client = Client::connect(&server).await;
    let wrong = "x".repeat(72);

    for _ in 0..2 {
        let reply = client.cmd(&format!("LOGIN ann {wrong}")).await;
        assert!(
            reply.no() && reply.tagged.contains("[AUTHENTICATIONFAILED]"),
            "{}",
            reply.tagged
        );
    }
    let last = client.cmd(&format!("LOGIN ann {wrong}")).await;

    assert!(last.no(), "{}", last.tagged);
    let bye = client.line().await;
    assert!(bye.starts_with("* BYE"), "{bye}");
    assert!(client.closed().await);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn au_33_logins_are_audited_with_the_outcome(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let (_, secret) = token(&w, ann).await;
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut client = Client::connect(&server).await;
    assert!(
        client
            .cmd(&format!("LOGIN ann {}", "y".repeat(72)))
            .await
            .no()
    );
    assert!(client.cmd(&format!("LOGIN ann {secret}")).await.ok());

    let filter = AuditFilter {
        action: Some("mail.imap.login".to_owned()),
        ..AuditFilter::default()
    };
    let events = w.cloud.identity.audit.search(&filter, 50).await.unwrap();

    let outcomes: Vec<&str> = events
        .iter()
        .rev()
        .map(|event| event.outcome.as_str())
        .collect();
    assert_eq!(outcomes, vec!["fail", "ok"]);
    let leaked = events
        .iter()
        .any(|event| format!("{:?}", event.details).contains(&secret));
    assert!(!leaked);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn authenticate_plain_supports_sasl_ir_continuation_cancel_and_refuses_proxy_login(
    db: PgPool,
) {
    use base64::Engine as _;
    let encode = |text: &str| base64::engine::general_purpose::STANDARD.encode(text.as_bytes());
    let w = world(db);
    let ann = user(&w, "ann").await;
    user(&w, "bob").await;
    let (_, secret) = token(&w, ann).await;
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;

    let mut inline = Client::connect(&server).await;
    let reply = inline
        .cmd(&format!(
            "AUTHENTICATE PLAIN {}",
            encode(&format!("\0ann\0{secret}"))
        ))
        .await;
    assert!(reply.ok(), "{}", reply.tagged);

    let mut continued = Client::connect(&server).await;
    continued.write(b"c1 AUTHENTICATE PLAIN\r\n").await;
    assert!(continued.line().await.starts_with('+'));
    continued
        .write(format!("{}\r\n", encode(&format!("ann\0ann\0{secret}"))).as_bytes())
        .await;
    assert!(continued.until("c1").await.ok());

    let mut cancelled = Client::connect(&server).await;
    cancelled.write(b"c1 AUTHENTICATE PLAIN\r\n").await;
    assert!(cancelled.line().await.starts_with('+'));
    cancelled.write(b"*\r\n").await;
    assert!(cancelled.until("c1").await.bad());

    let mut proxy = Client::connect(&server).await;
    let reply = proxy
        .cmd(&format!(
            "AUTHENTICATE PLAIN {}",
            encode(&format!("bob\0ann\0{secret}"))
        ))
        .await;
    assert!(
        reply.no() && reply.tagged.contains("AUTHORIZATIONFAILED"),
        "{}",
        reply.tagged
    );

    let mut oversized = Client::connect(&server).await;
    oversized.write(b"c1 AUTHENTICATE PLAIN\r\n").await;
    assert!(oversized.line().await.starts_with('+'));
    oversized.write(&vec![b'A'; 20_000]).await;
    assert!(oversized.closed().await);
}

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
