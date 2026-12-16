use crate::support::{deliver, fast_limits, session, start_with, world};
use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

#[sqlx::test(migrations = "../core/migrations")]
async fn copy_reports_copyuid_with_correct_pairs_and_ignores_missing_uids(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    for n in 0..3 {
        deliver(&w, ann, &format!("m{n}")).await;
    }
    assert!(c.cmd("CREATE Target").await.ok());
    assert!(c.put("Target", "pre-existing").await.ok());
    assert!(c.select("INBOX").await.ok());

    let copy = c.cmd("COPY 1,3 Target").await;
    let uid_copy = c.cmd("UID COPY 2 Target").await;
    let missing = c.cmd("UID COPY 900:901 Target").await;
    let nowhere = c.cmd("COPY 1 Nowhere").await;
    let status = c.cmd("STATUS Target (MESSAGES UIDVALIDITY)").await;

    let validity = status
        .text
        .split("UIDVALIDITY ")
        .nth(1)
        .unwrap()
        .split(')')
        .next()
        .unwrap()
        .to_owned();
    assert!(
        copy.tagged
            .contains(&format!("[COPYUID {validity} 1,3 2:3]")),
        "{} / {}",
        copy.tagged,
        validity
    );
    assert!(
        uid_copy
            .tagged
            .contains(&format!("[COPYUID {validity} 2 4]")),
        "{}",
        uid_copy.tagged
    );
    assert!(
        missing.ok() && !missing.tagged.contains("COPYUID"),
        "{}",
        missing.tagged
    );
    assert!(
        nowhere.no() && nowhere.tagged.contains("TRYCREATE"),
        "{}",
        nowhere.tagged
    );
    assert!(status.has("MESSAGES 4"), "{}", status.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn move_sends_copyuid_then_expunge_and_renumbers_the_view(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    for n in 0..3 {
        deliver(&w, ann, &format!("m{n}")).await;
    }
    assert!(c.cmd("CREATE Archive2").await.ok());
    assert!(c.select("INBOX").await.ok());

    let moved = c.cmd("MOVE 1:2 Archive2").await;
    let after = c.cmd("FETCH 1:* UID").await;
    let uid_move = c.cmd("UID MOVE 3 Archive2").await;
    let empty = c.cmd("STATUS INBOX (MESSAGES)").await;

    let copyuid = moved.text.find("COPYUID").expect("COPYUID");
    let expunge = moved.text.find("* 1 EXPUNGE").expect("EXPUNGE");
    assert!(copyuid < expunge, "{}", moved.text);
    assert!(moved.text.matches("EXPUNGE").count() == 2, "{}", moved.text);
    assert!(after.has("* 1 FETCH (UID 3)"), "{}", after.text);
    assert!(
        uid_move.has("* 1 EXPUNGE") && uid_move.ok(),
        "{}",
        uid_move.text
    );
    assert!(empty.has("MESSAGES 0"));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn expunge_and_uid_expunge_and_close_remove_only_deleted_messages(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    for n in 0..5 {
        deliver(&w, ann, &format!("m{n}")).await;
    }
    assert!(c.select("INBOX").await.ok());
    assert!(c.cmd("STORE 1:3 +FLAGS (\\Deleted)").await.ok());

    let selective = c.cmd("UID EXPUNGE 2:5").await;
    let rest = c.cmd("EXPUNGE").await;
    assert!(c.cmd("STORE 1 +FLAGS (\\Deleted)").await.ok());
    let close = c.cmd("CLOSE").await;
    assert!(c.select("INBOX").await.ok());
    let left = c.cmd("FETCH 1:* UID").await;

    assert!(
        selective.has("* 2 EXPUNGE\r\n* 2 EXPUNGE\r\n") && !selective.text.contains("* 3 EXPUNGE"),
        "{}",
        selective.text
    );
    assert!(rest.has("* 1 EXPUNGE"), "{}", rest.text);
    assert!(close.ok());
    assert!(
        left.has("* 1 FETCH (UID 5)") && !left.has("* 2 FETCH"),
        "{}",
        left.text
    );
}
