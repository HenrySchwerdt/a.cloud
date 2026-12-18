use acloud_api::{
    MailDnsCheckView, MailDnsRecordView, MailDomainSetup, MailDomainView, MailRecordState, Person,
};
use acloud_core::mail::Domain;
use acloud_core::secret::unix_now;
use acloud_core::{Cloud, Error};
use acloud_mail::Dns;
use acloud_mail::setup::{self, DnsRecord, State};
use laravel::config::Section;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::config::MailConfig;
use crate::http::handlers::admin_mail_addresses::views;
use crate::http::{Failure, Result};
use crate::identity::vault;

#[laravel::input]
#[validate(authenticated)]
pub struct NewDomain {
    #[validate(required.message("required"), max_length(255).message("max_length::max"))]
    name: String,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct DomainState {
    is_enabled: bool,
}

fn view(domain: &Domain) -> MailDomainView {
    MailDomainView {
        id: domain.id,
        name: domain.name.clone(),
        is_enabled: domain.is_enabled,
        dkim_selector: domain.dkim_selector.clone(),
        created_at: domain.created_at,
    }
}

fn record_view(record: &DnsRecord) -> MailDnsRecordView {
    MailDnsRecordView {
        purpose: record.purpose.to_owned(),
        name: record.name.clone(),
        kind: record.kind.to_owned(),
        value: record.value.clone(),
        priority: record.priority,
        keep_until: record.keep_until,
    }
}

fn state_view(state: State) -> MailRecordState {
    match state {
        State::Found => MailRecordState::Found,
        State::Missing => MailRecordState::Missing,
        State::Unknown => MailRecordState::Unknown,
    }
}

async fn published(cloud: &Cloud, domain: &Domain, hostname: &str) -> Result<Vec<DnsRecord>> {
    let retired: Vec<(String, String, i64)> = cloud
        .mail
        .retired_dkim(domain.id)
        .await?
        .into_iter()
        .map(|old| (old.selector, old.public_key, old.delete_after))
        .collect();
    let public = domain
        .dkim_key_sealed
        .as_deref()
        .and_then(|sealed| vault::open(sealed).ok())
        .and_then(|pem| setup::public_key_of(&pem));
    Ok(setup::records(
        &domain.name,
        hostname,
        domain.dkim_selector.as_deref(),
        public.as_deref(),
        &retired,
    ))
}

async fn setup_view(cloud: &Cloud, domain: &Domain, hostname: &str) -> Result<MailDomainSetup> {
    let records = published(cloud, domain, hostname).await?;

    Ok(MailDomainSetup {
        domain: view(domain),
        records: records.iter().map(record_view).collect(),
    })
}

#[laravel::query]
pub struct Focus {
    user: Option<i64>,
}

pub async fn index(Query(focus): Query<Focus>, cloud: Inject<Cloud>) -> Result<Page> {
    let domains: Vec<MailDomainView> = cloud.mail.domains().await?.iter().map(view).collect();
    let found = cloud.mail.addresses(None).await?;
    let addresses = views(&cloud, &found).await?;
    let people: Vec<Person> = cloud
        .users
        .list("", 500, 0)
        .await?
        .iter()
        .map(|user| Person {
            id: user.id,
            username: user.username.clone(),
            display_name: user.display_name.clone(),
        })
        .collect();

    let relay = cloud
        .mail
        .relay_settings()
        .await?
        .as_ref()
        .map(crate::http::handlers::admin_mail_relay::view);

    Ok(inertia::render(
        "admin/Mail",
        props! { domains, addresses, people, relay, focus => focus.user },
    ))
}

pub async fn store(cloud: Inject<Cloud>, Valid(input): Valid<NewDomain>) -> Result<Response> {
    let domain = cloud
        .mail
        .add_domain(input.name.trim())
        .await
        .map_err(|error| Failure::on_field(error, "name"))?;

    Ok((StatusCode::CREATED, Json(view(&domain))).into_response())
}

pub async fn update(
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<DomainState>,
) -> Result<Json<MailDomainView>> {
    cloud.mail.set_domain_enabled(id, input.is_enabled).await?;

    Ok(Json(view(&cloud.mail.domain(id).await?)))
}

pub async fn destroy(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<StatusCode> {
    cloud.mail.remove_domain(id).await?;

    Ok(StatusCode::NO_CONTENT)
}

pub async fn generate_key(
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    settings: Section<MailConfig>,
) -> Result<Json<MailDomainSetup>> {
    let current = cloud.mail.domain(id).await?;
    let key = tokio::task::spawn_blocking(setup::generate_dkim)
        .await
        .map_err(|error| Error::invalid("dkim", error.to_string()))?
        .map_err(|error| Error::invalid("dkim", error))?;
    retire_current(&cloud, &current).await?;
    let sealed = vault::seal(&key.pem)?;
    let mut stamp = unix_now();
    if current.dkim_selector.as_deref() == Some(format!("s{stamp}").as_str()) {
        stamp += 1;
    }
    let selector = format!("s{stamp}");
    cloud.mail.set_dkim(id, &selector, &sealed).await?;
    let domain = cloud.mail.domain(id).await?;

    Ok(Json(setup_view(&cloud, &domain, &settings.hostname).await?))
}

pub async fn remove_key(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<StatusCode> {
    cloud.mail.clear_dkim(id).await?;

    Ok(StatusCode::NO_CONTENT)
}

pub async fn records(
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    settings: Section<MailConfig>,
) -> Result<Json<MailDomainSetup>> {
    let domain = cloud.mail.domain(id).await?;

    Ok(Json(setup_view(&cloud, &domain, &settings.hostname).await?))
}

pub async fn check(
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    settings: Section<MailConfig>,
) -> Result<Json<Vec<MailDnsCheckView>>> {
    let domain = cloud.mail.domain(id).await?;
    let wanted = published(&cloud, &domain, &settings.hostname).await?;
    let dns = Dns::system().map_err(|error| Error::invalid("dns", error))?;
    let states = setup::check(&dns, &settings.hostname, &wanted).await;
    let checks = wanted
        .iter()
        .zip(states)
        .map(|(record, state)| MailDnsCheckView {
            record: record_view(record),
            state: state_view(state),
        })
        .collect();

    Ok(Json(checks))
}

async fn retire_current(cloud: &Cloud, domain: &Domain) -> Result<()> {
    let (Some(selector), Some(sealed)) = (&domain.dkim_selector, &domain.dkim_key_sealed) else {
        return Ok(());
    };
    let public = vault::open(sealed)
        .ok()
        .and_then(|pem| setup::public_key_of(&pem));
    if let Some(public) = public {
        cloud.mail.retire_dkim(domain.id, selector, &public).await?;
    }

    Ok(())
}
