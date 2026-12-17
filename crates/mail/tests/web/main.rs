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
        inline_images: Vec::new(),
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

#[test]
fn text_markup_becomes_safe_html_with_a_plain_alternative() {
    let html = acloud_mail::web::to_html(
        "Hello **bold** and *soft* [site](https://x.example) <b>raw</b>\n- one\n- two\n> quoted",
        0,
    );
    assert!(html.contains("<strong>bold</strong>") && html.contains("<em>soft</em>"));
    assert!(html.contains("<a href=\"https://x.example\">site</a>"));
    assert!(html.contains("&lt;b&gt;raw&lt;/b&gt;") && !html.contains("<b>"));
    assert!(html.contains("<ul><li>one</li><li>two</li></ul>") && html.contains("<blockquote"));
    let unsafe_link =
        acloud_mail::web::to_html("[x](javascript:alert(1)) [y](data:text/html,1)", 0);
    assert!(!unsafe_link.contains("href"));
    let picture = acloud_mail::web::to_html("![logo](inline:1) ![gone](inline:2)", 1);
    assert!(picture.contains("cid:inline1") && !picture.contains("cid:inline2"));
    assert_eq!(
        acloud_mail::web::to_plain("a ![logo](inline:1) b"),
        "a [logo] b"
    );
}

#[test]
fn a_message_with_markup_and_a_picture_carries_both_bodies() {
    let mut message = outgoing();
    message.body = "See **this** ![pic](inline:1)".to_owned();
    message.inline_images = vec![Attachment {
        name: "pic.png".to_owned(),
        content_type: "image/png".to_owned(),
        data: vec![1, 2, 3],
    }];
    let raw = build(&message, false).unwrap();
    let parsed = parse(&raw).unwrap();
    assert!(parsed.text.contains("[pic]") && !parsed.text.contains("inline:1"));
    assert!(parsed.html.unwrap().contains("<strong>this</strong>"));
    assert!(
        parsed
            .parts
            .iter()
            .any(|part| part.content_id.as_deref() == Some("inline1") && part.is_inline)
    );
}
