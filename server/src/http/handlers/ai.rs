use acloud_api::{
    AiChatRequest, AiChatResponse, AiConfirmResponse, AiContext, AiHistoryItem, AiPublicStatus,
};
use acloud_core::Cloud;
use acloud_mail::web::WebMail;
use acloud_matrix::Matrix;
use laravel::prelude::*;

use crate::ai::agent;
use crate::ai::settings;
use crate::ai::tools::ToolEnv;
use crate::http::{Failure, Result};
use crate::support::Account;

#[laravel::input]
#[serde(rename_all = "camelCase")]
pub struct HistoryItemInput {
    #[validate(required.message("required"), max_length(32))]
    role: String,
    #[validate(required.message("required"), max_length(8000))]
    content: String,
}

#[laravel::input]
#[serde(rename_all = "camelCase")]
pub struct ContextInput {
    #[validate(required.message("required"), max_length(64))]
    app: String,
    #[validate(required.message("required"), max_length(512))]
    path: String,
    #[serde(default)]
    title: Option<String>,
    #[serde(default)]
    file_id: Option<i64>,
    #[serde(default)]
    file_kind: Option<String>,
    #[serde(default)]
    room_id: Option<String>,
    #[serde(default)]
    thread_id: Option<i64>,
    #[serde(default)]
    page_id: Option<i64>,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct ChatInput {
    #[validate(max_items(30))]
    messages: Vec<HistoryItemInput>,
    context: ContextInput,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct ConfirmInput {
    #[validate(required.message("required"), max_length(128))]
    token: String,
    approve: bool,
}

pub async fn status(cloud: Inject<Cloud>) -> Result<Json<AiPublicStatus>> {
    let loaded = settings::load(&cloud).await;
    Ok(Json(loaded.public_status()))
}

pub async fn chat(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    webmail: Inject<WebMail>,
    matrix: Inject<Matrix>,
    Valid(input): Valid<ChatInput>,
) -> Result<Json<AiChatResponse>> {
    let loaded = settings::load(&cloud).await;
    if !loaded.enabled {
        return Err(Failure::invalid("ai", "disabled"));
    }
    let env = ToolEnv {
        account: &account,
        cloud: &cloud,
        webmail: &webmail,
        matrix: &matrix,
    };
    let req = AiChatRequest {
        messages: input
            .messages
            .into_iter()
            .map(|m| AiHistoryItem {
                role: m.role,
                content: m.content,
            })
            .collect(),
        context: AiContext {
            app: input.context.app,
            path: input.context.path,
            title: input.context.title,
            file_id: input.context.file_id,
            file_kind: input.context.file_kind,
            room_id: input.context.room_id,
            thread_id: input.context.thread_id,
            page_id: input.context.page_id,
        },
    };
    let answer = agent::run_chat(&env, &loaded, &req)
        .await
        .map_err(|error| laravel::abort_with(502, error))?;
    Ok(Json(answer))
}

pub async fn confirm(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    webmail: Inject<WebMail>,
    matrix: Inject<Matrix>,
    Valid(input): Valid<ConfirmInput>,
) -> Result<Json<AiConfirmResponse>> {
    let loaded = settings::load(&cloud).await;
    if !loaded.enabled {
        return Err(Failure::invalid("ai", "disabled"));
    }
    let env = ToolEnv {
        account: &account,
        cloud: &cloud,
        webmail: &webmail,
        matrix: &matrix,
    };
    let answer = agent::confirm(&env, &loaded, &input.token, input.approve)
        .await
        .map_err(|error| laravel::abort_with(400, error))?;
    Ok(Json(answer))
}
