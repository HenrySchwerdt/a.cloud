use acloud_core::collections::{Collection, Kind};
use axum::response::Response;

use super::rows::{CollectionRow, ObjectRow};
use super::{kind_of, principal_href};
use crate::error::DavError;
use crate::propfind::{Depth, Plan};
use crate::props::Known;
use crate::render::Ctx;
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

async fn home(call: &Call, depth: Depth, plan: &Plan, ctx: Ctx<'_>) -> Result<Response, DavError> {
    let kind = kind_of(call);
    let own = call.route.href();
    let principal = principal_href(call);
    let collections: Vec<Collection> = if depth == Depth::One {
        call.cloud().collections.list(call.user_id(), kind).await?
    } else {
        call.cloud().collections.list(call.user_id(), kind).await?;
        Vec::new()
    };
    let mut multistatus = plan.multistatus(ctx, collections.len() + 1);
    multistatus.push(&VirtualRow {
        href: &own,
        name: &call.user.username,
        kind: RowKind::Collection,
        principal_href: &principal,
    });
    for found in &collections {
        multistatus.push(&CollectionRow {
            collection: found,
            kind,
            base: &call.route.base,
            principal_href: &principal,
        });
    }
    Ok(multistatus.finish())
}

async fn collection(
    call: &Call,
    depth: Depth,
    plan: &Plan,
    ctx: Ctx<'_>,
    uri: &str,
) -> Result<Response, DavError> {
    let kind = kind_of(call);
    let found = call
        .cloud()
        .collections
        .find(call.user_id(), kind, uri)
        .await?;
    let heads = if depth == Depth::One {
        call.cloud()
            .collections
            .heads(call.user_id(), kind, uri)
            .await?
    } else {
        Vec::new()
    };
    let principal = principal_href(call);
    let mut multistatus = plan.multistatus(ctx, heads.len() + 1);
    multistatus.push(&CollectionRow {
        collection: &found,
        kind,
        base: &call.route.base,
        principal_href: &principal,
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
    let kind = kind_of(call);
    let found = call
        .cloud()
        .collections
        .object(call.user_id(), kind, uri, object)
        .await?;
    let prefix = super::collection_href(call, uri);
    let mut multistatus = plan.multistatus(ctx, 1);
    multistatus.push(&ObjectRow::from_object(&found, &prefix, kind));
    Ok(multistatus.finish())
}

pub(crate) const fn is_calendar(kind: Kind) -> bool {
    matches!(kind, Kind::Calendar)
}
