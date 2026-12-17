use acloud_api::{
    AdminSessionView, AdminUser, GroupView, ImportProblemView, ImportRowView, ImportUsersResult,
    InvitationView, TeamFolderView, UserDetailView, UserFactorsView,
};
use acloud_core::Cloud;
use acloud_core::files::Usage;
use acloud_core::groups::Group;
use acloud_core::identity::AuditFilter;
use acloud_core::users::UserFilter;
use acloud_core::users::import::{self, Outcome};
use acloud_core::users::invitations::Invitation;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::support::views;

const EVENTS: i64 = 20;
const OTHERS: i64 = 500;

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct UserGroups {
    group_ids: Vec<i64>,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct Import {
    #[validate(required.message("required"), max_length(500000).message("max_length::max"))]
    csv: String,
    #[serde(default)]
    dry_run: bool,
    #[serde(default)]
    all_or_nothing: bool,
}

pub fn invitation(invitation: &Invitation, groups: &[Group]) -> InvitationView {
    InvitationView {
        id: invitation.id,
        email: invitation.email.clone(),
        display_name: invitation.display_name.clone(),
        groups: invitation
            .group_ids
            .iter()
            .filter_map(|id| groups.iter().find(|group| group.id == *id))
            .map(|group| group.name.clone())
            .collect(),
        quota_bytes: invitation.quota_bytes,
        created_at: invitation.created_at,
        expires_at: invitation.expires_at,
    }
}

async fn sessions_of(cloud: &Cloud, id: i64) -> Result<Vec<AdminSessionView>> {
    Ok(cloud
        .identity
        .sessions
        .list(id)
        .await?
        .into_iter()
        .map(|item| AdminSessionView {
            id: item.id,
            device: item.user_agent,
            ip: item.ip,
            method: item.method,
            created_at: item.created_at,
            last_seen_at: item.last_seen_at,
            is_sso: item.is_sso,
        })
        .collect())
}

async fn factors_of(cloud: &Cloud, id: i64) -> Result<UserFactorsView> {
    Ok(UserFactorsView {
        totp: cloud
            .identity
            .factors
            .totp(id)
            .await?
            .is_some_and(|state| state.is_confirmed),
        passkeys: i64::try_from(cloud.identity.passkeys.list(id).await?.len()).unwrap_or(0),
        recovery_remaining: cloud.identity.factors.recovery_remaining(id).await?,
    })
}

async fn events_of(cloud: &Cloud, username: &str) -> Result<Vec<acloud_api::AuditEventView>> {
    Ok(cloud
        .identity
        .audit
        .search(
            &AuditFilter {
                object: Some(username.to_owned()),
                ..AuditFilter::default()
            },
            EVENTS,
        )
        .await?
        .into_iter()
        .map(|row| acloud_api::AuditEventView {
            id: row.id,
            at: row.at,
            actor: row.actor_name,
            action: row.action,
            outcome: row.outcome,
            object_type: row.object_type,
            object_id: row.object_id,
            object_label: row.object_label,
            ip: row.ip,
            user_agent: row.user_agent,
            details: row.details.0,
        })
        .collect())
}

pub async fn show(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<Page> {
    let found = cloud.users.find(id).await?;
    let usage = cloud.files.usage(id).await?;
    let user = views::admin_user(&found, usage);
    let groups: Vec<GroupView> = cloud
        .groups
        .of_user(id)
        .await?
        .iter()
        .map(views::group)
        .collect();
    let every_group: Vec<GroupView> = cloud
        .groups
        .list()
        .await?
        .iter()
        .map(views::group)
        .collect();
    let sessions = sessions_of(&cloud, id).await?;
    let factors = factors_of(&cloud, id).await?;
    let events = events_of(&cloud, &found.username).await?;
    let detail = UserDetailView {
        user,
        groups,
        sessions,
        factors,
        events,
    };

    let people: Vec<AdminUser> = cloud
        .users
        .filtered(&UserFilter::default(), OTHERS, 0)
        .await?
        .iter()
        .filter(|other| other.id != id)
        .map(|other| {
            views::admin_user(
                other,
                Usage {
                    used: 0,
                    trashed: 0,
                    versions: 0,
                    quota: other.quota_bytes,
                },
            )
        })
        .collect();
    let teams: Vec<TeamFolderView> = cloud
        .teams
        .list()
        .await?
        .iter()
        .filter(|folder| folder.deleted_at.is_none())
        .map(views::team_folder)
        .collect();

    Ok(inertia::render(
        "admin/User",
        props! { detail, groups => every_group, users => people, teams },
    ))
}

pub async fn set_groups(
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<UserGroups>,
) -> Result<Redirect> {
    cloud.groups.set_for_user(id, &input.group_ids).await?;

    Ok(Redirect::back())
}

pub async fn end_session(
    Params((id, session)): Params<(i64, i64)>,
    cloud: Inject<Cloud>,
) -> Result<Redirect> {
    cloud.users.find(id).await?;
    cloud.identity.sessions.end(id, session).await?;

    Ok(Redirect::back())
}

pub async fn end_sessions(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<Redirect> {
    cloud.users.find(id).await?;
    cloud.identity.sessions.end_others(id, None).await?;

    Ok(Redirect::back())
}

fn row_view(outcome: Outcome) -> ImportRowView {
    let row = outcome.row;
    ImportRowView {
        line: i64::try_from(row.line).unwrap_or(0),
        username: row.username,
        display_name: row.display_name,
        email: row.email,
        groups: row.groups,
        quota_bytes: row.quota_bytes,
        problems: row
            .problems
            .into_iter()
            .map(|problem| ImportProblemView {
                field: problem.field.to_owned(),
                code: problem.code.to_owned(),
                detail: problem.detail,
            })
            .collect(),
        created: outcome.created,
        generated_password: outcome.generated_password,
    }
}

pub async fn import(
    cloud: Inject<Cloud>,
    Valid(input): Valid<Import>,
) -> Result<Json<ImportUsersResult>> {
    let rows = import::parse(&input.csv)?;
    let outcomes = cloud
        .users
        .import(rows, input.dry_run, input.all_or_nothing)
        .await?;
    let created =
        i64::try_from(outcomes.iter().filter(|outcome| outcome.created).count()).unwrap_or(0);

    Ok(Json(ImportUsersResult {
        rows: outcomes.into_iter().map(row_view).collect(),
        created,
    }))
}
