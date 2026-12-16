use crate::support::{
    Client, Door, Running, Tuning, World, messages, start, submission, submission_implicit, world,
};

async fn open(running: &Running, world: &World, door: &Door, authed: bool) -> Client {
    match (door, authed) {
        (Door::Inbound, _) => {
            let mut client = Client::greeting(running.inbound).await;
            client.ehlo().await;
            client
        }
        (Door::Starttls, true) => submission(running, world, "alice").await,
        (Door::Implicit, true) => submission_implicit(running, world, "alice").await,
        (Door::Starttls, false) => {
            let mut client = Client::greeting(running.submission).await;
            client.ehlo().await;
            client.expect("STARTTLS", 220).await;
            client.upgrade(&running.certificate).await;
            client.ehlo().await;
            client
        }
        (Door::Implicit, false) => {
            let mut client = Client::connect_tls(running.implicit, &running.certificate).await;
            assert_eq!(client.reply().await.0, 220);
            client.ehlo().await;
            client
        }
    }
}

struct Row {
    door: Door,
    authed: bool,
    from: &'static str,
    to: &'static str,
    mail: u16,
    rcpt: u16,
}

fn inbound_rows() -> Vec<Row> {
    vec![
        Row {
            door: Door::Inbound,
            authed: false,
            from: "x@elsewhere.example",
            to: "alice@here.example",
            mail: 250,
            rcpt: 250,
        },
        Row {
            door: Door::Inbound,
            authed: false,
            from: "bob@here.example",
            to: "alice@here.example",
            mail: 250,
            rcpt: 250,
        },
        Row {
            door: Door::Inbound,
            authed: false,
            from: "x@elsewhere.example",
            to: "y@third.example",
            mail: 250,
            rcpt: 554,
        },
        Row {
            door: Door::Inbound,
            authed: false,
            from: "alice@here.example",
            to: "y@third.example",
            mail: 250,
            rcpt: 554,
        },
    ]
}

fn rows() -> Vec<Row> {
    let mut rows = inbound_rows();
    for door in [Door::Starttls, Door::Implicit] {
        rows.push(Row {
            door,
            authed: false,
            from: "alice@here.example",
            to: "bob@here.example",
            mail: 530,
            rcpt: 0,
        });
    }
    for (from, to, mail, rcpt) in [
        ("alice@here.example", "bob@here.example", 250, 250),
        ("alice@here.example", "y@third.example", 250, 250),
        ("x@elsewhere.example", "bob@here.example", 553, 0),
        ("bob@here.example", "bob@here.example", 553, 0),
    ] {
        rows.push(Row {
            door: Door::Starttls,
            authed: true,
            from,
            to,
            mail,
            rcpt,
        });
        rows.push(Row {
            door: Door::Implicit,
            authed: true,
            from,
            to,
            mail,
            rcpt,
        });
    }
    rows
}

#[tokio::test]
async fn sm_50_the_relay_matrix_gives_the_exact_reply_and_queues_nothing() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    for row in rows() {
        let mut client = open(&running, &world, &row.door, row.authed).await;
        let (code, text) = client.cmd(&format!("MAIL FROM:<{}>", row.from)).await;
        assert_eq!(code, row.mail, "{} -> {}: {text}", row.from, row.to);
        if row.rcpt != 0 {
            let (code, text) = client.cmd(&format!("RCPT TO:<{}>", row.to)).await;
            assert_eq!(code, row.rcpt, "{} -> {}: {text}", row.from, row.to);
        }
        if row.mail != 250 || row.rcpt != 250 {
            let (code, _) = client.cmd("DATA").await;
            assert_ne!(code, 354);
        }
    }
    assert!(world.cloud.mail.claim_due(10).await.unwrap().is_empty());
    assert!(messages(&world, world.alice).await.is_empty());
}

#[tokio::test]
async fn sm_50_authentication_is_not_offered_or_accepted_on_port_25() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = Client::greeting(running.inbound).await;
    let ehlo = client.ehlo().await;
    assert!(!ehlo.contains("AUTH"));
    assert_eq!(client.cmd("AUTH PLAIN AGFsaWNlAHg=").await.0, 503);
}

#[tokio::test]
async fn sm_51_routing_tricks_never_relay() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = Client::greeting(running.inbound).await;
    client.ehlo().await;
    client.expect("MAIL FROM:<x@elsewhere.example>", 250).await;
    for address in [
        "user%external.example@here.example",
        "@a.example:user@b.example",
        "\"user@external.example\"@here.example",
        "user@external.example",
        "user!external.example@here.example",
    ] {
        let (code, text) = client.cmd(&format!("RCPT TO:<{address}>")).await;
        assert!(code >= 500 || code == 421, "{address} gave {code} {text}");
        if code == 421 {
            return;
        }
    }
}

#[tokio::test]
async fn sm_52_and_sm_09d_case_and_trailing_dot_match_once_and_local_parts_keep_working() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    for address in [
        "ALICE@Here.Example.",
        "Alice@here.example",
        "alice@HERE.EXAMPLE",
    ] {
        let mut client = Client::greeting(running.inbound).await;
        client.ehlo().await;
        client.expect("MAIL FROM:<x@elsewhere.example>", 250).await;
        client.expect(&format!("RCPT TO:<{address}>"), 250).await;
    }
}

#[tokio::test]
async fn sm_55_vrfy_and_expn_are_refused_for_everybody() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut anonymous = Client::greeting(running.inbound).await;
    anonymous.ehlo().await;
    let mut member = submission(&running, &world, "alice").await;
    for client in [&mut anonymous, &mut member] {
        for command in ["VRFY alice", "EXPN staff"] {
            let (code, text) = client.cmd(command).await;
            assert_eq!(code, 502, "{text}");
            assert!(text.contains("5.5.1"));
        }
    }
}

#[tokio::test]
async fn sm_57_a_disabled_account_answers_like_a_missing_one() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let bob = world.cloud.users.find(world.bob).await.unwrap();
    world
        .cloud
        .users
        .update(
            bob.id,
            &acloud_core::users::UserUpdate {
                display_name: bob.display_name.clone(),
                email: None,
                is_admin: false,
                is_disabled: true,
                quota_bytes: None,
            },
        )
        .await
        .unwrap();
    let mut answers = Vec::new();
    for address in ["bob@here.example", "nobody@here.example"] {
        let mut client = Client::greeting(running.inbound).await;
        client.ehlo().await;
        client.expect("MAIL FROM:<x@elsewhere.example>", 250).await;
        answers.push(client.cmd(&format!("RCPT TO:<{address}>")).await);
    }
    assert_eq!(answers[0], answers[1]);
    assert_eq!(answers[0].0, 550);
}

#[tokio::test]
async fn sm_06_and_sm_56_failed_recipients_are_counted_per_session_and_end_it() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut other = Client::greeting(running.inbound).await;
    other.ehlo().await;
    let mut client = Client::greeting(running.inbound).await;
    client.ehlo().await;
    client.expect("MAIL FROM:<x@elsewhere.example>", 250).await;
    for _ in 0..4 {
        assert_eq!(client.cmd("RCPT TO:<ghost@here.example>").await.0, 550);
    }
    assert_eq!(client.cmd("RCPT TO:<ghost@here.example>").await.0, 421);
    assert!(client.closed().await);
    other.expect("MAIL FROM:<x@elsewhere.example>", 250).await;
    other.expect("RCPT TO:<alice@here.example>", 250).await;
}
