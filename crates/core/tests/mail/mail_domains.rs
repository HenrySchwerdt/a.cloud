use crate::support::{user, world};
use acloud_core::Error;
use acloud_core::mail::{AddressKind, parse_address};
use sqlx::PgPool;

#[sqlx::test]
async fn domain_and_local_part_are_compared_case_insensitively(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let domain = w.cloud.mail.add_domain("Example.COM").await.unwrap();
    assert_eq!(domain.name, "example.com");
    w.cloud
        .mail
        .add_address(domain.id, "Ann.Smith", ann, AddressKind::Primary)
        .await
        .unwrap();

    for spelled in [
        "ann.smith@example.com",
        "ANN.SMITH@EXAMPLE.COM",
        "Ann.Smith@Example.Com",
    ] {
        assert_eq!(
            w.cloud.mail.resolve_recipient(spelled).await.unwrap(),
            Some(ann)
        );
    }
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("other@example.com")
            .await
            .unwrap(),
        None
    );
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("ann.smith@elsewhere.org")
            .await
            .unwrap(),
        None
    );
}

#[sqlx::test]
async fn the_same_address_in_two_cases_cannot_be_registered_twice(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let domain = w.cloud.mail.add_domain("example.com").await.unwrap();
    w.cloud
        .mail
        .add_address(domain.id, "ann", ann, AddressKind::Primary)
        .await
        .unwrap();
    let clash = w
        .cloud
        .mail
        .add_address(domain.id, "ANN", bob, AddressKind::Alias)
        .await;
    assert!(matches!(clash, Err(Error::AlreadyExists(_))));
}

#[test]
fn addresses_with_control_characters_or_excess_length_are_rejected() {
    let long_local = format!("{}@example.com", "a".repeat(65));
    let long_domain = format!("a@{}.com", "b".repeat(250));
    let long_label = format!("a@{}.com", "b".repeat(64));
    let whole = format!(
        "{}@{}.{}.{}.com",
        "a".repeat(64),
        "b".repeat(63),
        "c".repeat(63),
        "d".repeat(63)
    );
    let too_long_whole = format!("{whole}{}", "e".repeat(100));
    let bad = [
        "ann\u{0}@example.com",
        "ann\r\n@example.com",
        "a\tb@example.com",
        "ann@exa\u{7f}mple.com",
        "ann smith@example.com",
        "ann@",
        "@example.com",
        "ann",
        ".ann@example.com",
        "an..n@example.com",
        "ann@example..com",
        "ann@example.com.",
        "ann@-example.com",
        "ann@[127.0.0.1]",
        "annä@example.com",
        "ann@exämple.com",
        "a(b)@example.com",
        long_local.as_str(),
        long_domain.as_str(),
        long_label.as_str(),
        too_long_whole.as_str(),
    ];
    for address in bad {
        assert!(
            parse_address(address).is_err(),
            "{address:?} must be rejected"
        );
    }
    assert!(parse_address("a@b").is_ok());
    assert!(parse_address(&format!("{}@example.com", "a".repeat(64))).is_ok());
    assert!(parse_address("first.last+tag@sub.example.com").is_ok());
    assert!(parse_address("o'brien@example.com").is_ok());
}

#[sqlx::test]
async fn resolving_a_malformed_address_is_an_error_not_an_unknown_recipient(db: PgPool) {
    let w = world(db);
    let result = w.cloud.mail.resolve_recipient("bad\u{0}@example.com").await;
    assert!(matches!(result, Err(Error::Invalid { .. })));
}

#[sqlx::test]
async fn catch_all_is_off_by_default_and_exact_addresses_win(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let domain = w.cloud.mail.add_domain("example.com").await.unwrap();
    w.cloud
        .mail
        .add_address(domain.id, "ann", ann, AddressKind::Primary)
        .await
        .unwrap();
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("anything@example.com")
            .await
            .unwrap(),
        None
    );

    w.cloud
        .mail
        .set_catch_all(domain.id, Some(bob))
        .await
        .unwrap();
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("anything@example.com")
            .await
            .unwrap(),
        Some(bob)
    );
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("ANN@example.com")
            .await
            .unwrap(),
        Some(ann)
    );

    w.cloud.mail.set_catch_all(domain.id, None).await.unwrap();
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("anything@example.com")
            .await
            .unwrap(),
        None
    );
}

#[sqlx::test]
async fn a_literal_star_local_part_is_not_a_catch_all(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let domain = w.cloud.mail.add_domain("example.com").await.unwrap();
    w.cloud
        .mail
        .add_address(domain.id, "ann", ann, AddressKind::Primary)
        .await
        .unwrap();
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("*@example.com")
            .await
            .unwrap(),
        None
    );
}

#[sqlx::test]
async fn disabled_domains_and_disabled_users_do_not_receive(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let domain = w.cloud.mail.add_domain("example.com").await.unwrap();
    w.cloud
        .mail
        .add_address(domain.id, "ann", ann, AddressKind::Primary)
        .await
        .unwrap();
    w.cloud
        .mail
        .set_domain_enabled(domain.id, false)
        .await
        .unwrap();
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("ann@example.com")
            .await
            .unwrap(),
        None
    );
    w.cloud
        .mail
        .set_domain_enabled(domain.id, true)
        .await
        .unwrap();
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("ann@example.com")
            .await
            .unwrap(),
        Some(ann)
    );
    sqlx::query("UPDATE users SET is_disabled = TRUE WHERE id = $1")
        .bind(ann)
        .execute(&w.db)
        .await
        .unwrap();
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("ann@example.com")
            .await
            .unwrap(),
        None
    );
}

#[sqlx::test]
async fn one_primary_address_per_user_and_aliases_resolve_to_the_same_user(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let domain = w.cloud.mail.add_domain("example.com").await.unwrap();
    w.cloud
        .mail
        .add_address(domain.id, "ann", ann, AddressKind::Primary)
        .await
        .unwrap();
    w.cloud
        .mail
        .add_address(domain.id, "a", ann, AddressKind::Alias)
        .await
        .unwrap();
    let second = w
        .cloud
        .mail
        .add_address(domain.id, "ann2", ann, AddressKind::Primary)
        .await;
    assert!(second.is_err());
    assert_eq!(
        w.cloud
            .mail
            .resolve_recipient("a@example.com")
            .await
            .unwrap(),
        Some(ann)
    );
    assert_eq!(w.cloud.mail.addresses_of(ann).await.unwrap().len(), 2);
}

#[sqlx::test]
async fn the_dkim_key_is_kept_sealed_and_the_selector_is_validated(db: PgPool) {
    let w = world(db);
    let domain = w.cloud.mail.add_domain("example.com").await.unwrap();
    assert!(
        w.cloud
            .mail
            .set_dkim(domain.id, "bad selector", "sealed")
            .await
            .is_err()
    );
    assert!(w.cloud.mail.set_dkim(domain.id, "s1", "").await.is_err());
    w.cloud
        .mail
        .set_dkim(domain.id, "s1", "v1:sealed-key-material")
        .await
        .unwrap();
    let stored = w.cloud.mail.domain(domain.id).await.unwrap();
    assert_eq!(stored.dkim_selector.as_deref(), Some("s1"));
    assert_eq!(
        stored.dkim_key_sealed.as_deref(),
        Some("v1:sealed-key-material")
    );
    w.cloud.mail.clear_dkim(domain.id).await.unwrap();
    let cleared = w.cloud.mail.domain(domain.id).await.unwrap();
    assert!(cleared.dkim_selector.is_none() && cleared.dkim_key_sealed.is_none());
}

#[sqlx::test]
async fn domain_names_are_validated_and_unique(db: PgPool) {
    let w = world(db);
    w.cloud.mail.add_domain("example.com").await.unwrap();
    assert!(matches!(
        w.cloud.mail.add_domain("EXAMPLE.com").await,
        Err(Error::AlreadyExists(_))
    ));
    for bad in [
        "",
        "a b.com",
        "exa\u{0}mple.com",
        "-x.com",
        "x..com",
        "über.de",
    ] {
        assert!(w.cloud.mail.add_domain(bad).await.is_err(), "{bad:?}");
    }
}
