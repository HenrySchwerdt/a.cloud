use crate::support::{
    Client, Running, Tuning, World, deliver, messages, open_transaction, raw_of, start, world,
};

const SENDER: &str = "sender@elsewhere.example";
const RECIPIENT: &str = "alice@here.example";

fn smuggling(variant: &str) -> String {
    format!(
        "From: a@elsewhere.example\r\nSubject: s\r\n\r\nbody{variant}MAIL FROM:<a@b.example>\r\nRCPT TO:<alice@here.example>\r\nDATA\r\nSubject: smuggled\r\n\r\nx\r\n.\r\n"
    )
}

async fn assert_one_refusal(client: &mut Client, world: &World) {
    let (code, text) = client.reply().await;
    assert_eq!(code, 554, "{text}");
    assert!(text.contains("5.6.0"), "{text}");
    client.send("EHLO marker.example\r\n").await;
    let (code, text) = client.reply().await;
    assert_eq!(code, 250);
    assert!(
        text.contains("marker.example"),
        "a second transaction answered first: {text}"
    );
    assert!(messages(world, world.alice).await.is_empty());
}

async fn smuggle(variant: &str, chunk: usize) {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = open_transaction(&running, SENDER, RECIPIENT).await;
    client
        .send_chunked(smuggling(variant).as_bytes(), chunk)
        .await;
    assert_one_refusal(&mut client, &world).await;
}

async fn variants(chunk: usize) {
    for variant in [
        "\n.\r\n",
        "\r.\r\n",
        "\n.\n",
        "\r.\r",
        "\r\n.\n",
        "\r\n.\r\r\n",
        "\r\n.\r",
    ] {
        smuggle(variant, chunk).await;
    }
}

#[tokio::test]
async fn sm_10_to_14_smuggling_variants_are_refused_once_and_run_no_command() {
    variants(4096).await;
}

#[tokio::test]
async fn sm_15_smuggling_variants_split_at_every_offset_are_refused_once() {
    variants(1).await;
}

#[tokio::test]
async fn sm_15_the_real_terminator_split_at_every_offset_is_accepted_once() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = open_transaction(&running, SENDER, RECIPIENT).await;
    client
        .send_chunked(
            b"From: a@elsewhere.example\r\nSubject: ok\r\n\r\nbody\r\n.\r\n",
            1,
        )
        .await;
    let (code, text) = client.reply().await;
    assert_eq!(code, 250, "{text}");
    assert_eq!(messages(&world, world.alice).await.len(), 1);
}

#[tokio::test]
async fn sm_16_a_leading_space_before_the_dot_is_data_and_a_carriage_return_run_is_refused() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = open_transaction(&running, SENDER, RECIPIENT).await;
    client
        .send("From: a@elsewhere.example\r\nSubject: s\r\n\r\nline\r\n .\r\nmore\r\n.\r\n")
        .await;
    let (code, text) = client.reply().await;
    assert_eq!(code, 250, "{text}");
    let stored = messages(&world, world.alice).await;
    let raw = raw_of(&world, &stored[0]).await;
    assert!(String::from_utf8_lossy(&raw).contains("\r\n .\r\nmore\r\n"));
    let mut second = open_transaction(&running, SENDER, RECIPIENT).await;
    second
        .send("From: a@elsewhere.example\r\nSubject: s\r\n\r\nline\r\r\n.\r\n")
        .await;
    let (code, _) = second.reply().await;
    assert_eq!(code, 554);
}

#[tokio::test]
async fn sm_17_dot_stuffing_is_removed_exactly_once() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = open_transaction(&running, SENDER, RECIPIENT).await;
    client
        .send("From: a@elsewhere.example\r\nSubject: dots\r\n\r\n..\r\n.a\r\n...\r\nQUJD\r\n..\r\n.\r\n")
        .await;
    let (code, text) = client.reply().await;
    assert_eq!(code, 250, "{text}");
    let stored = messages(&world, world.alice).await;
    let raw = String::from_utf8(raw_of(&world, &stored[0]).await).unwrap();
    assert!(
        raw.ends_with("\r\n\r\n.\r\na\r\n..\r\nQUJD\r\n.\r\n"),
        "{raw:?}"
    );
}

#[tokio::test]
async fn sm_18_pipelined_commands_are_answered_in_order_in_one_write() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = Client::greeting(running.inbound).await;
    let ehlo = client.ehlo().await;
    assert!(ehlo.contains("PIPELINING"));
    client
        .send(format!(
            "MAIL FROM:<{SENDER}>\r\nRCPT TO:<{RECIPIENT}>\r\nDATA\r\nFrom: a@elsewhere.example\r\nSubject: p\r\n\r\nbody\r\n.\r\nQUIT\r\n"
        ))
        .await;
    let mut codes = Vec::new();
    for _ in 0..5 {
        codes.push(client.reply().await.0);
    }
    assert_eq!(codes, [250, 250, 354, 250, 221]);
    assert_eq!(messages(&world, world.alice).await.len(), 1);
}

async fn bdat_session(running: &Running) -> Client {
    let mut client = Client::greeting(running.inbound).await;
    client.ehlo().await;
    client.expect(&format!("MAIL FROM:<{SENDER}>"), 250).await;
    client.expect(&format!("RCPT TO:<{RECIPIENT}>"), 250).await;
    client
}

#[tokio::test]
async fn sm_43_a_bdat_chunk_with_the_data_terminator_is_data_and_chunks_join() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = bdat_session(&running).await;
    let first =
        "From: a@elsewhere.example\r\nSubject: b\r\n\r\nx\r\n.\r\nMAIL FROM:<a@b.example>\r\ny\r";
    client
        .send(format!("BDAT {}\r\n{first}", first.len()))
        .await;
    assert_eq!(client.reply().await.0, 250);
    let second = "\nz\r\n";
    client
        .send(format!("BDAT {} LAST\r\n{second}", second.len()))
        .await;
    let (code, text) = client.reply().await;
    assert_eq!(code, 250, "{text}");
    let stored = messages(&world, world.alice).await;
    let raw = String::from_utf8(raw_of(&world, &stored[0]).await).unwrap();
    assert!(raw.contains("x\r\n.\r\nMAIL FROM:<a@b.example>\r\ny\r\nz\r\n"));
}

#[tokio::test]
async fn sm_43_a_bare_line_feed_inside_bdat_is_refused() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = bdat_session(&running).await;
    let chunk = "From: a@elsewhere.example\r\nSubject: b\r\n\r\nline\nmore\r\n";
    client
        .send(format!("BDAT {} LAST\r\n{chunk}", chunk.len()))
        .await;
    let (code, text) = client.reply().await;
    assert_eq!(code, 554, "{text}");
    assert!(messages(&world, world.alice).await.is_empty());
}

#[tokio::test]
async fn sm_40_a_bdat_chunk_over_the_size_limit_is_refused_without_reading_it() {
    let world = world().await;
    let mut tuning = Tuning::default();
    tuning.inbound.max_message_bytes = 1000;
    let running = start(&world, tuning).await;
    let mut client = bdat_session(&running).await;
    let (code, text) = client.cmd("BDAT 5000 LAST").await;
    assert_eq!((code, text.contains("5.3.4")), (552, true));
    assert!(client.closed().await);
}

#[tokio::test]
async fn sm_41_chunks_adding_up_past_the_limit_are_refused_and_dropped() {
    let world = world().await;
    let mut tuning = Tuning::default();
    tuning.inbound.max_message_bytes = 1000;
    let running = start(&world, tuning).await;
    let mut client = bdat_session(&running).await;
    let chunk = "a".repeat(600);
    client.send(format!("BDAT 600\r\n{chunk}")).await;
    assert_eq!(client.reply().await.0, 250);
    client.send("BDAT 600 LAST\r\n").await;
    assert_eq!(client.reply().await.0, 552);
    assert!(messages(&world, world.alice).await.is_empty());
}

#[tokio::test]
async fn sm_42_bdat_state_errors_and_a_command_between_chunks_reset_the_transaction() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = Client::greeting(running.inbound).await;
    client.ehlo().await;
    assert_eq!(client.cmd("BDAT 0 LAST").await.0, 503);
    client.expect(&format!("MAIL FROM:<{SENDER}>"), 250).await;
    client.expect(&format!("RCPT TO:<{RECIPIENT}>"), 250).await;
    client.send("BDAT 4\r\nabcd").await;
    assert_eq!(client.reply().await.0, 250);
    assert_eq!(client.cmd("DATA").await.0, 503);
    assert_eq!(client.cmd("BDAT 0 LAST").await.0, 503);
    assert!(messages(&world, world.alice).await.is_empty());
}

#[tokio::test]
async fn sm_44_a_bdat_size_of_twenty_digits_is_a_syntax_error() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = bdat_session(&running).await;
    assert_eq!(client.cmd("BDAT 99999999999999999999 LAST").await.0, 501);
    assert_eq!(client.cmd("BDAT -5 LAST").await.0, 501);
}

#[tokio::test]
async fn sm_45_a_client_that_stalls_inside_a_bdat_chunk_is_disconnected() {
    let world = world().await;
    let mut tuning = Tuning::default();
    tuning.inbound.data_timeout = std::time::Duration::from_millis(300);
    let running = start(&world, tuning).await;
    let mut client = bdat_session(&running).await;
    client.send("BDAT 1000\r\nabc").await;
    let (code, _) = client.reply().await;
    assert_eq!(code, 421);
    assert!(client.closed().await);
}

#[tokio::test]
async fn delivery_is_durable_before_the_250_reaches_the_client() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = Client::greeting(running.inbound).await;
    client.ehlo().await;
    let (code, _) = deliver(
        &mut client,
        SENDER,
        RECIPIENT,
        "From: a@elsewhere.example\r\nSubject: d\r\n\r\nx\r\n",
    )
    .await;
    assert_eq!(code, 250);
    let directory = tempfile::tempdir().unwrap();
    let fresh = crate::support::open_cloud(&world.url, directory.path()).await;
    let found = fresh
        .mail
        .search(world.alice, None, &acloud_core::mail::Query::default())
        .await
        .unwrap();
    assert_eq!(found.len(), 1);
}
