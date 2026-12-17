use std::sync::Arc;

use acloud_mail::setup::{DnsRecord, State, check, generate_dkim, records};
use acloud_mail::{Dns, Records};

use crate::support::sign;

fn find<'a>(all: &'a [DnsRecord], purpose: &str) -> &'a DnsRecord {
    all.iter().find(|r| r.purpose == purpose).unwrap()
}

#[test]
fn the_records_to_publish_name_the_server_the_key_and_the_policy() {
    let key = generate_dkim().unwrap();
    let all = records(
        "here.example",
        "mx.here.example",
        Some("s1"),
        Some(&key.public_key),
        &[],
    );
    assert_eq!(find(&all, "mx").value, "mx.here.example.");
    assert_eq!(find(&all, "mx").priority, Some(10));
    assert_eq!(find(&all, "spf").value, "v=spf1 mx -all");
    assert_eq!(find(&all, "dkim").name, "s1._domainkey.here.example");
    assert!(find(&all, "dkim").value.starts_with("v=DKIM1; k=rsa; p="));
    assert_eq!(find(&all, "dmarc").name, "_dmarc.here.example");
    assert_eq!(
        records("here.example", "mx.here.example", None, None, &[]).len(),
        3
    );
}

#[tokio::test]
async fn a_generated_key_signs_mail_that_its_published_record_verifies() {
    let key = generate_dkim().unwrap();
    let all = records(
        "here.example",
        "mx.here.example",
        Some("s1"),
        Some(&key.public_key),
        &[],
    );
    let records_cache = Arc::new(Records::closed());
    records_cache.put_dkim_key("s1._domainkey.here.example", &find(&all, "dkim").value);
    let dns = Dns::fixture(Arc::clone(&records_cache)).unwrap();
    let fixture = crate::support::DkimFixture {
        pem: key.pem,
        record: String::new(),
    };
    let message = "From: a@here.example\r\nTo: b@x.example\r\nSubject: s\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\nMessage-ID: <1@here.example>\r\n\r\nbody\r\n";
    let signed = sign(&fixture, "here.example", "s1", message, false);
    let parsed = mail_auth::AuthenticatedMessage::parse(signed.as_bytes()).unwrap();
    let results = dns
        .authenticator
        .verify_dkim(mail_auth::Parameters::new(&parsed).with_cache(&*dns.records))
        .await;
    assert_eq!(results[0].result(), &mail_auth::DkimResult::Pass);
}

#[tokio::test]
async fn the_live_check_reports_what_is_published_and_what_is_missing() {
    let key = generate_dkim().unwrap();
    let all = records(
        "here.example",
        "mx.here.example",
        Some("s1"),
        Some(&key.public_key),
        &[],
    );
    let cache = Arc::new(Records::closed());
    cache.put_mx("here.example", &["mx.here.example"]);
    cache.put_spf("here.example", "v=spf1 mx -all");
    let dns = Dns::fixture(cache).unwrap();
    let states = check(&dns, "mx.here.example", &all).await;
    assert_eq!(
        states,
        [State::Found, State::Found, State::Missing, State::Missing]
    );
    let wrong_host = check(&dns, "other.example", &all).await;
    assert_eq!(wrong_host[0], State::Missing);
}

#[test]
fn the_public_key_can_be_derived_again_from_the_stored_private_key() {
    let key = generate_dkim().unwrap();
    assert_eq!(
        acloud_mail::setup::public_key_of(&key.pem),
        Some(key.public_key)
    );
    assert_eq!(acloud_mail::setup::public_key_of("garbage"), None);
}

#[tokio::test]
async fn a_retired_key_stays_published_and_checked_beside_the_new_one() {
    let old = generate_dkim().unwrap();
    let new = generate_dkim().unwrap();
    let retired = [("s1".to_owned(), old.public_key.clone(), 1_900_000_000)];
    let all = records(
        "here.example",
        "mx.here.example",
        Some("s2"),
        Some(&new.public_key),
        &retired,
    );
    assert_eq!(find(&all, "dkim").name, "s2._domainkey.here.example");
    assert_eq!(
        find(&all, "dkim-retired").name,
        "s1._domainkey.here.example"
    );
    let cache = Arc::new(Records::closed());
    cache.put_dkim_key(
        "s1._domainkey.here.example",
        &find(&all, "dkim-retired").value,
    );
    let dns = Dns::fixture(cache).unwrap();
    let states = check(&dns, "mx.here.example", &all).await;
    let index = all
        .iter()
        .position(|r| r.purpose == "dkim-retired")
        .unwrap();
    assert_eq!(states[index], State::Found);
}
