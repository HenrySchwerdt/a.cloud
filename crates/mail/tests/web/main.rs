#![expect(clippy::unwrap_used)]

use acloud_mail::web::{
    Attachment, Outgoing, Recipient, attachment, build, has_remote_content, parse, recipient,
};

fn outgoing() -> Outgoing {
    Outgoing {
        from: Recipient {
            name: "Ann".to_owned(),
            address: "ann@here.example".to_owned(),
        },
        to: vec![recipient("Bob <bob@there.example>").unwrap()],
        cc: Vec::new(),
        bcc: vec![recipient("hidden@there.example").unwrap()],
        subject: "Plan\r\nBcc: evil@x.example".to_owned(),
        body: "line one\r\nline two".to_owned(),
        message_id: "id1@here.example".to_owned(),
        date: 1_800_000_000,
        in_reply_to: Some("parent@there.example".to_owned()),
        references: vec!["parent@there.example".to_owned()],
        attachments: vec![Attachment {
            name: "a.txt".to_owned(),
            content_type: "text/plain".to_owned(),
            data: b"payload".to_vec(),
        }],
    }
}

#[test]
fn a_built_message_reads_back_and_keeps_bcc_out_of_the_delivered_copy() {
    let delivered = build(&outgoing(), false).unwrap();
    let text = String::from_utf8_lossy(&delivered).to_lowercase();
    assert!(!text.contains("hidden@there.example") && !text.contains("\r\nbcc:"));
    let parsed = parse(&delivered).unwrap();
    assert!(parsed.bcc.is_empty());
    assert_eq!(parsed.to[0].address, "bob@there.example");
    assert_eq!(parsed.text.trim(), "line one\r\nline two");
    assert_eq!(parsed.parts[0].name, "a.txt");
    assert_eq!(attachment(&delivered, 0).unwrap().1, b"payload");
    let stored = build(&outgoing(), true).unwrap();
    assert_eq!(
        parse(&stored).unwrap().bcc[0].address,
        "hidden@there.example"
    );
}

#[test]
fn recipients_must_be_plain_addresses() {
    assert!(recipient("a@b.example").is_ok());
    assert!(recipient("\"A\" <a@b.example>").is_ok());
    assert!(recipient("a b@c.example").is_err());
    assert!(recipient("no-at-sign").is_err());
}

#[test]
fn remote_content_is_found_in_images_and_styles() {
    assert!(has_remote_content("<img src=\"https://t.example/p.gif\">"));
    assert!(has_remote_content(
        "<div style=\"background:url(http://t.example/x)\">"
    ));
    assert!(!has_remote_content(
        "<a href=\"https://x.example\">link</a><img src=\"cid:a\">"
    ));
}
