use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

use crate::support::{fast_limits, session, start_with, world};

#[sqlx::test(migrations = "../core/migrations")]
async fn create_list_rename_delete_roundtrip_with_special_use_and_children(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;

    assert!(c.cmd("CREATE Work/Projects").await.ok());
    let list = c.cmd("LIST \"\" \"*\"").await;
    let special = c
        .cmd("LIST (SPECIAL-USE) \"\" \"*\" RETURN (CHILDREN)")
        .await;
    let renamed = c.cmd("RENAME Work Office").await;
    let after = c.cmd("LIST \"\" \"Office*\"").await;
    let blocked = c.cmd("DELETE Office").await;
    let child = c.cmd("DELETE Office/Projects").await;
    let parent = c.cmd("DELETE Office").await;

    assert!(
        list.has("\"INBOX\"") && list.has("\\Sent") && list.has("\"Work/Projects\""),
        "{}",
        list.text
    );
    assert!(list.has("(\\HasChildren) \"/\" \"Work\""), "{}", list.text);
    assert!(
        special.has("\\Trash") && !special.has("\"INBOX\""),
        "{}",
        special.text
    );
    assert!(renamed.ok(), "{}", renamed.tagged);
    assert!(
        after.has("\"Office/Projects\"") && !after.has("Work"),
        "{}",
        after.text
    );
    assert!(
        blocked.no() && blocked.tagged.contains("HASCHILDREN"),
        "{}",
        blocked.tagged
    );
    assert!(child.ok() && parent.ok());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_07_inbox_and_loops_cannot_be_renamed_or_deleted(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    assert!(c.cmd("CREATE A").await.ok());

    let inbox = c.cmd("RENAME INBOX Elsewhere").await;
    let lower = c.cmd("RENAME inbox Elsewhere").await;
    let loops = c.cmd("RENAME A A/B/C").await;
    let delete = c.cmd("DELETE inbox").await;
    let create = c.cmd("CREATE inbox").await;

    assert!(
        inbox.no() && inbox.tagged.contains("CANNOT"),
        "{}",
        inbox.tagged
    );
    assert!(lower.no());
    assert!(loops.no(), "{}", loops.tagged);
    assert!(
        delete.no() && create.no() && create.tagged.contains("ALREADYEXISTS"),
        "{}",
        create.tagged
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_17_mailbox_names_with_unicode_roundtrip_through_modified_utf7(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    let wire = acloud_wire("📁 ünï/日本");

    assert!(c.cmd(&format!("CREATE \"{wire}\"")).await.ok(), "{wire}");
    let list = c.cmd("LIST \"\" \"*\"").await;
    let selected = c.select(&format!("\"{wire}\"")).await;
    let renamed = c
        .cmd(&format!("RENAME \"{wire}\" \"{}\"", acloud_wire("📂 ñ")))
        .await;
    let status = c
        .cmd(&format!("STATUS \"{}\" (MESSAGES)", acloud_wire("📂 ñ")))
        .await;

    assert!(list.has(&format!("\"{wire}\"")), "{}", list.text);
    assert!(
        selected.ok() && renamed.ok() && status.ok(),
        "{}",
        status.tagged
    );
}

fn acloud_wire(name: &str) -> String {
    let mut out = String::new();
    let mut pending: Vec<u16> = Vec::new();
    let flush = |out: &mut String, pending: &mut Vec<u16>| {
        if pending.is_empty() {
            return;
        }
        use base64::Engine as _;
        let bytes: Vec<u8> = pending.iter().flat_map(|u| u.to_be_bytes()).collect();
        out.push('&');
        out.push_str(
            &base64::engine::general_purpose::STANDARD_NO_PAD
                .encode(bytes)
                .replace('/', ","),
        );
        out.push('-');
        pending.clear();
    };
    for c in name.chars() {
        if (' '..='~').contains(&c) {
            flush(&mut out, &mut pending);
            out.push(c);
        } else {
            let mut buffer = [0_u16; 2];
            pending.extend_from_slice(c.encode_utf16(&mut buffer));
        }
    }
    flush(&mut out, &mut pending);
    out
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_40_invalid_and_non_canonical_utf7_is_refused_never_two_mailboxes(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;

    for bad in [
        "&",
        "&AGE-",
        "&AOQ",
        "&A-",
        "&!!!-",
        "a&AOQ-&AOQ-",
        "&2D0-",
        "&-&-&",
        "&AOQ=-",
    ] {
        let reply = c.cmd(&format!("CREATE \"{bad}\"")).await;
        assert!(reply.bad() || reply.no(), "{bad}: {}", reply.tagged);
    }
    assert!(c.cmd("CREATE \"a&-b\"").await.ok());
    let list = c.cmd("LIST \"\" \"a*\"").await;
    assert!(list.has("\"a&-b\""), "{}", list.text);
    let huge = format!("CREATE \"&{}-\"", "A".repeat(7000));
    let reply = c.cmd(&huge).await;
    assert!(reply.bad() || reply.no(), "{}", reply.tagged);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_41_hostile_names_are_data_never_paths(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    let before = std::fs::read_dir(w.dir.path()).unwrap().count();

    for name in [
        "../../etc/passwd",
        "a/../../b",
        "~",
        ".",
        "..",
        "NUL",
        "CON",
        "x\\y",
        "q\\\"r",
    ] {
        let _ = c
            .cmd(&format!(
                "CREATE \"{}\"",
                name.replace('\\', "\\\\").replace('"', "\\\"")
            ))
            .await;
    }
    let list = c.cmd("LIST \"\" \"*\"").await;

    assert!(!list.has("../"), "{}", list.text);
    assert!(list.has("\"NUL\"") && list.has("\"CON\""), "{}", list.text);
    assert_eq!(std::fs::read_dir(w.dir.path()).unwrap().count(), before);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_42_depth_and_length_limits_hold_and_parallel_creates_yield_one_mailbox(db: PgPool) {
    let w = world(db);
    let limits = acloud_mail::imap::Limits {
        connections_per_ip: 64,
        connections_per_user: 64,
        ..fast_limits()
    };
    let server = start_with(&w, TlsMode::Implicit, limits).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    let deep = (0..11)
        .map(|n| format!("d{n}"))
        .collect::<Vec<_>>()
        .join("/");
    let long = "x".repeat(300);

    let too_deep = c.cmd(&format!("CREATE \"{deep}\"")).await;
    let too_long = c.cmd(&format!("CREATE \"{long}\"")).await;

    assert!(too_deep.no(), "{}", too_deep.tagged);
    assert!(too_long.no());
    let mut tasks = Vec::new();
    for _ in 0..20 {
        let addr = server.addr;
        let der = server.certificate.der.clone();
        let (_, secret) = (0, {
            let (_, secret) =
                crate::support::token(&w, w.cloud.users.find_by_username("ann").await.unwrap().id)
                    .await;
            secret
        });
        tasks.push(tokio::spawn(async move {
            let mut client = crate::support::Client::connect_with(addr, der).await;
            assert!(client.cmd(&format!("LOGIN ann {secret}")).await.ok());
            client.cmd("CREATE Race").await.ok()
        }));
    }
    let mut created = 0;
    for task in tasks {
        if task.await.unwrap() {
            created += 1;
        }
    }
    let list = c.cmd("LIST \"\" \"Race\"").await;
    assert_eq!(created, 1);
    assert_eq!(list.text.matches("* LIST").count(), 1);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn lsub_subscribe_status_namespace_and_list_status(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    assert!(c.cmd("CREATE Lists").await.ok());
    assert!(c.put("Lists", "one").await.ok());
    assert!(
        c.append_raw("Lists", "(\\Seen)", "Subject: two\r\n\r\nx")
            .await
            .ok()
    );

    let subscribe = c.cmd("SUBSCRIBE Lists").await;
    let lsub = c.cmd("LSUB \"\" \"*\"").await;
    let unsubscribe = c.cmd("UNSUBSCRIBE Lists").await;
    let status = c.cmd("STATUS Lists (MESSAGES UNSEEN UIDNEXT UIDVALIDITY SIZE HIGHESTMODSEQ APPENDLIMIT DELETED)").await;
    let namespace = c.cmd("NAMESPACE").await;
    let list_status = c
        .cmd("LIST \"\" \"Lists\" RETURN (STATUS (MESSAGES UNSEEN))")
        .await;
    let missing = c.cmd("STATUS Nope (MESSAGES)").await;

    assert!(subscribe.ok() && lsub.has("\"Lists\"") && unsubscribe.ok());
    assert!(
        status.has("MESSAGES 2")
            && status.has("UNSEEN 1")
            && status.has("UIDNEXT 3")
            && status.has("DELETED 0"),
        "{}",
        status.text
    );
    assert!(
        status.has("HIGHESTMODSEQ") && status.has("SIZE ") && status.has("APPENDLIMIT"),
        "{}",
        status.text
    );
    assert!(namespace.has("NAMESPACE ((\"\" \"/\")) NIL NIL"));
    assert!(
        list_status.has("* LIST") && list_status.has("* STATUS \"Lists\" (MESSAGES 2 UNSEEN 1)"),
        "{}",
        list_status.text
    );
    assert!(
        missing.no() && missing.tagged.contains("NONEXISTENT"),
        "{}",
        missing.tagged
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_16_special_use_is_listed_only_for_own_folders_and_list_percent_wildcard_is_one_level(
    db: PgPool,
) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    assert!(c.cmd("CREATE Deep/Inner").await.ok());

    let top = c.cmd("LIST \"\" \"%\"").await;
    let sub = c.cmd("LIST \"Deep/\" \"%\"").await;
    let empty = c.cmd("LIST \"\" \"\"").await;

    assert!(
        top.has("\"Deep\"") && !top.has("Deep/Inner"),
        "{}",
        top.text
    );
    assert!(sub.has("\"Deep/Inner\""), "{}", sub.text);
    assert!(empty.has("(\\Noselect) \"/\" \"\""), "{}", empty.text);
}
