use acloud_api::{AgentCallView, AgentFolderOption, AgentTokenView, CreatedAgentToken};
use acloud_core::Cloud;
use acloud_core::agents::{AgentCall, AgentToken, NewAgentToken, READ, WRITE};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::identity::confirm;
use crate::support::Account;

const CALLS_SHOWN: i64 = 50;

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct NewAgent {
    #[validate(required.message("required"), max_length(64).message("max_length::max"))]
    name: String,
    #[serde(default)]
    write: bool,
    folder_ids: Vec<i64>,
    #[validate(min_value(1).message("min_value::min"), max_value(365).message("max_value::max"))]
    days: i64,
}

fn token_view(token: &AgentToken) -> AgentTokenView {
    let scopes = [(READ, "read"), (WRITE, "write")]
        .into_iter()
        .filter(|(bit, _)| token.scopes & bit != 0)
        .map(|(_, name)| name.to_owned())
        .collect();
    AgentTokenView {
        id: token.id,
        name: token.name.clone(),
        scopes,
        folders: token
            .folders
            .iter()
            .map(|folder| AgentFolderOption {
                id: folder.id,
                name: folder.name.clone(),
            })
            .collect(),
        created_at: token.created_at,
        expires_at: token.expires_at,
        last_used_at: token.last_used_at,
        revoked_at: token.revoked_at,
    }
}

fn call_view(call: &AgentCall) -> AgentCallView {
    AgentCallView {
        id: call.id,
        agent_name: call.agent_name.clone(),
        tool: call.tool.clone(),
        summary: call.summary.clone(),
        outcome: call.outcome.clone(),
        created_at: call.created_at,
    }
}

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let user = account.user.id;
    let tokens: Vec<AgentTokenView> = cloud
        .agents
        .list(user)
        .await?
        .iter()
        .map(token_view)
        .collect();
    let calls: Vec<AgentCallView> = cloud
        .agents
        .calls(user, CALLS_SHOWN)
        .await?
        .iter()
        .map(call_view)
        .collect();
    let root = cloud.files.root(user).await?;
    let folders: Vec<AgentFolderOption> = cloud
        .files
        .children(user, root.node.id)
        .await?
        .into_iter()
        .filter(|entry| entry.node.is_dir)
        .map(|entry| AgentFolderOption {
            id: entry.node.id,
            name: entry.name,
        })
        .collect();
    let endpoint = format!("{}/mcp", laravel::config().app.url.trim_end_matches('/'));

    Ok(inertia::render(
        "account/Agents",
        props! { tokens, calls, folders, endpoint },
    ))
}

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    session: Session,
    cloud: Inject<Cloud>,
    Valid(input): Valid<NewAgent>,
) -> Result<Response> {
    confirm::require(&session)?;
    let scopes = READ | if input.write { WRITE } else { 0 };
    let new = NewAgentToken {
        name: input.name,
        scopes,
        folder_ids: input.folder_ids,
        days: input.days,
    };
    let (token, secret) = cloud.agents.issue(account.user.id, new).await?;
    let created = CreatedAgentToken {
        token: token_view(&token),
        secret,
    };

    Ok((StatusCode::CREATED, Json(created)).into_response())
}

pub async fn destroy(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Redirect> {
    cloud.agents.revoke(account.user.id, id).await?;

    Ok(Redirect::back())
}
