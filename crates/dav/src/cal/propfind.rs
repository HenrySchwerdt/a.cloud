use acloud_core::collections::{Collection, Kind, ShareEntry, SharedWith};
use axum::response::Response;

use super::access::resolve;
use super::rows::{CollectionRow, ObjectRow, Shared};
use super::{kind_of, principal_href};
use crate::error::DavError;
use crate::propfind::{Depth, Plan};
use crate::props::Known;
use crate::render::{Ctx, Multistatus};
use crate::rows::{Kind as RowKind, VirtualRow};
use crate::state::Call;

const COLLECTION_DEFAULTS: [Known; 12] = [
    Known::ResourceType,
    Known::DisplayName,
    Known::GetCtag,
    Known::SyncToken,
    Known::SupportedReportSet,
    Known::CurrentUserPrivilegeSet,
    Known::Owner,
    Known::SupportedComponents,
    Known::ETag,
    Known::ContentLength,
    Known::ContentType,
    Known::LastModified,
];

pub(crate) fn defaults() -> Vec<crate::props::Prop> {
    COLLECTION_DEFAULTS
        .iter()
        .copied()
        .map(crate::props::Prop::Known)
        .collect()
}

pub(crate) async fn run(call: &Call, depth: Depth, plan: &Plan) -> Result<Response, DavError> {
    let instance = call.dav.instance().await?;
    let ctx = Ctx::new(instance, None);
    match call.route.segments.as_slice() {
        [] => home(call, depth, plan, ctx).await,
        [uri] => collection(call, depth, plan, ctx, uri).await,
        [uri, object] => single(call, plan, ctx, uri, object).await,
        _ => Err(DavError::not_found()),
    }
}

fn owner_principal(name: &str) -> String {
    format!(
        "/remote.php/dav/principals/users/{}/",
        crate::path::encode_path("", &[name.to_owned()])
    )
}

async fn invited(call: &Call, plan: &Plan, kind: Kind, uri: &str) -> Vec<ShareEntry> {
    if !plan.wants(Known::Invite) {
        return Vec::new();
    }
    call.cloud()
        .collections
        .shares_of(call.user_id(), kind, uri)
        .await
        .unwrap_or_default()
}

async fn home(call: &Call, depth: Depth, plan: &Plan, ctx: Ctx<'_>) -> Result<Response, DavError> {
    let kind = kind_of(call);
    let own = call.route.href();
    let principal = principal_href(call);
    let (collections, shared): (Vec<Collection>, Vec<SharedWith>) = if depth == Depth::One {
        let list = call.cloud().collections.list(call.user_id(), kind).await?;
        let shared = call
            .cloud()
            .collections
            .shared_with(call.user_id(), kind)
            .await?;
        (
            list,
            shared
                .into_iter()
                .filter(|entry| entry.role.sees_details())
                .collect(),
        )
    } else {
        call.cloud().collections.list(call.user_id(), kind).await?;
        (Vec::new(), Vec::new())
    };
    let mut multistatus = plan.multistatus(ctx, collections.len() + shared.len() + 3);
    multistatus.push(&VirtualRow {
        href: &own,
        name: &call.user.username,
        kind: RowKind::Collection,
        principal_href: &principal,
        email: None,
    });
    for found in &collections {
        let people = invited(call, plan, kind, &found.uri).await;
        multistatus.push(&CollectionRow {
            collection: found,
            kind,
            base: &call.route.base,
            principal_href: &principal,
            shared: None,
            invited: &people,
        });
    }
    push_shared(&mut multistatus, call, kind, &principal, &shared);
    if depth == Depth::One && kind == Kind::Calendar {
        super::schedule::push_rows(call, &mut multistatus, &principal);
    }
    Ok(multistatus.finish())
}

fn push_shared(
    multistatus: &mut Multistatus<'_>,
    call: &Call,
    kind: Kind,
    principal: &str,
    shared: &[SharedWith],
) {
    let owners: Vec<String> = shared
        .iter()
        .map(|entry| owner_principal(&entry.owner_username))
        .collect();
    let infos: Vec<Shared<'_>> = shared
        .iter()
        .zip(&owners)
        .map(|(entry, owner)| Shared {
            home: &entry.home_uri,
            role: entry.role,
            owner_principal: owner,
            owner_display: &entry.owner_display_name,
        })
        .collect();
    for (entry, info) in shared.iter().zip(&infos) {
        multistatus.push(&CollectionRow {
            collection: &entry.collection,
            kind,
            base: &call.route.base,
            principal_href: principal,
            shared: Some(info),
            invited: &[],
        });
    }
}

async fn collection(
    call: &Call,
    depth: Depth,
    plan: &Plan,
    ctx: Ctx<'_>,
    uri: &str,
) -> Result<Response, DavError> {
    if kind_of(call) == Kind::Calendar && matches!(uri, "inbox" | "outbox") {
        return super::schedule::collection(call, depth, plan, ctx, uri).await;
    }
    let kind = kind_of(call);
    let access = resolve(call, uri).await?;
    let found = call
        .cloud()
        .collections
        .find(access.owner, kind, &access.uri)
        .await?;
    let heads = if depth == Depth::One {
        access.heads(
            call.cloud()
                .collections
                .heads(access.owner, kind, &access.uri)
                .await?,
        )
    } else {
        Vec::new()
    };
    let principal = principal_href(call);
    let people = if access.is_shared() {
        Vec::new()
    } else {
        invited(call, plan, kind, uri).await
    };
    let owner = access.owner_name.as_deref().map(owner_principal);
    let owner_display = match &access.owner_name {
        Some(name) => call
            .cloud()
            .collections
            .user_by_name(name)
            .await?
            .map(|user| user.display_name)
            .unwrap_or_default(),
        None => String::new(),
    };
    let info = owner.as_deref().map(|owner| Shared {
        home: uri,
        role: access.role,
        owner_principal: owner,
        owner_display: &owner_display,
    });
    let mut multistatus = plan.multistatus(ctx, heads.len() + 1);
    multistatus.push(&CollectionRow {
        collection: &found,
        kind,
        base: &call.route.base,
        principal_href: &principal,
        shared: info.as_ref(),
        invited: &people,
    });
    let prefix = super::collection_href(call, uri);
    for head in &heads {
        multistatus.push(&ObjectRow::from_head(head, &prefix, kind));
    }
    Ok(multistatus.finish())
}

async fn single(
    call: &Call,
    plan: &Plan,
    ctx: Ctx<'_>,
    uri: &str,
    object: &str,
) -> Result<Response, DavError> {
    if kind_of(call) == Kind::Calendar && uri == "inbox" {
        return super::schedule::message(call, plan, ctx, object).await;
    }
    let kind = kind_of(call);
    let access = resolve(call, uri).await?;
    let found = access.object(
        call.cloud()
            .collections
            .object(access.owner, kind, &access.uri, object)
            .await?,
    )?;
    let prefix = super::collection_href(call, uri);
    let mut multistatus = plan.multistatus(ctx, 1);
    multistatus.push(&ObjectRow::from_object(&found, &prefix, kind));
    Ok(multistatus.finish())
}

pub(crate) const fn is_calendar(kind: Kind) -> bool {
    matches!(kind, Kind::Calendar)
}
