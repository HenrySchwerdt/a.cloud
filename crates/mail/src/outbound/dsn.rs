use mail_builder::MessageBuilder;
use mail_builder::headers::content_type::ContentType;
use mail_builder::mime::{BodyPart, MimePart};

use crate::smtp::headers;

pub struct Failure {
    pub recipient: String,
    pub reason: String,
}

fn ascii(text: &str) -> String {
    text.chars()
        .map(|c| {
            if c.is_ascii_graphic() || c == ' ' {
                c
            } else {
                '?'
            }
        })
        .take(500)
        .collect()
}

fn report_text(hostname: &str, failures: &[Failure]) -> String {
    let mut text = String::from("Your message could not be delivered to these recipients:\r\n\r\n");
    for failure in failures {
        text.push_str(&format!(
            "  {}: {}\r\n",
            ascii(&failure.recipient),
            ascii(&failure.reason)
        ));
    }
    text.push_str(&format!("\r\nThis is the mail system at {hostname}.\r\n"));
    text
}

fn status_text(hostname: &str, failures: &[Failure]) -> String {
    let mut text = format!("Reporting-MTA: dns; {hostname}\r\n");
    for failure in failures {
        text.push_str(&format!(
            "\r\nFinal-Recipient: rfc822; {}\r\nAction: failed\r\nStatus: 5.0.0\r\nDiagnostic-Code: smtp; {}\r\n",
            ascii(&failure.recipient),
            ascii(&failure.reason)
        ));
    }
    text
}

pub fn build(
    hostname: &str,
    sender: &str,
    failures: &[Failure],
    original: &[u8],
) -> Option<Vec<u8>> {
    if sender.is_empty() || failures.is_empty() {
        return None;
    }
    let returned = String::from_utf8_lossy(headers::split(original).0).into_owned();
    let status = MimePart::raw(BodyPart::Text(status_text(hostname, failures).into()))
        .header("Content-Type", ContentType::new("message/delivery-status"));
    let headers_part = MimePart::raw(BodyPart::Text(returned.into()))
        .header("Content-Type", ContentType::new("text/rfc822-headers"));
    let text = MimePart::new("text/plain", report_text(hostname, failures));
    let report = MimePart::new(
        ContentType::new("multipart/report").attribute("report-type", "delivery-status"),
        vec![text, status, headers_part],
    );
    MessageBuilder::new()
        .from((
            "Mail Delivery System".to_owned(),
            format!("mailer-daemon@{hostname}"),
        ))
        .to(sender.to_owned())
        .subject("Undelivered Mail Returned to Sender")
        .message_id(format!(
            "{}@{hostname}",
            acloud_core::secret::random_token(20).to_lowercase()
        ))
        .header(
            "Auto-Submitted",
            mail_builder::headers::raw::Raw::new("auto-replied"),
        )
        .body(report)
        .write_to_vec()
        .ok()
}
