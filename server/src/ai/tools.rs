use std::collections::BTreeMap;
use std::sync::LazyLock;

use acloud_api::AiImageAttachment;
use acloud_core::Cloud;
use acloud_core::identity::{NewAuditEvent, Outcome as AuditOutcome};
use acloud_mail::web::WebMail;
use acloud_matrix::Matrix;
use serde_json::{Value, json};

use crate::ai::providers::ToolSpec;
use crate::ai::settings::StoredAiSettings;
use crate::ai::{tools_files, tools_suite};
use crate::support::Account;

pub struct ToolEnv<'a> {
    pub account: &'a Account,
    pub cloud: &'a Cloud,
    pub webmail: &'a WebMail,
    pub matrix: &'a Matrix,
}

pub struct ToolOutcome {
    pub summary: String,
    pub content: String,
    pub images: Vec<AiImageAttachment>,
}

fn file_read_specs() -> Vec<ToolSpec> {
    vec![
        ToolSpec {
            name: "search_suite",
            app: "files",
            write: false,
            description: "Search across files, wiki pages, project issues, mail, events and contacts.",
            parameters: json!({"type":"object","properties":{"query":{"type":"string"},"kind":{"type":"string"},"limit":{"type":"integer"}},"required":["query"]}),
        },
        ToolSpec {
            name: "find_photos",
            app: "files",
            write: false,
            description: "Find image and photo files in Drive by name or keyword.",
            parameters: json!({"type":"object","properties":{"query":{"type":"string"},"limit":{"type":"integer"}}}),
        },
        ToolSpec {
            name: "inspect_office_file",
            app: "office",
            write: false,
            description: "Inspect a DOCX, XLSX or PPTX file by file_id and read its slides, sheets or text.",
            parameters: json!({"type":"object","properties":{"file_id":{"type":"integer"}},"required":["file_id"]}),
        },
        ToolSpec {
            name: "render_slide_preview",
            app: "office",
            write: false,
            description: "Render a visual preview of a PowerPoint slide (1-based slide_number).",
            parameters: json!({"type":"object","properties":{"file_id":{"type":"integer"},"slide_number":{"type":"integer"}},"required":["file_id","slide_number"]}),
        },
    ]
}

fn suite_read_specs() -> Vec<ToolSpec> {
    vec![
        ToolSpec {
            name: "list_today_events",
            app: "calendar",
            write: false,
            description: "List today's calendar events for the user.",
            parameters: json!({"type":"object","properties":{}}),
        },
        ToolSpec {
            name: "list_my_issues",
            app: "projects",
            write: false,
            description: "List open project issues assigned to the user.",
            parameters: json!({"type":"object","properties":{}}),
        },
        ToolSpec {
            name: "list_wiki_spaces",
            app: "wiki",
            write: false,
            description: "List wiki spaces the user can view.",
            parameters: json!({"type":"object","properties":{"query":{"type":"string"}}}),
        },
        ToolSpec {
            name: "list_mail_inbox",
            app: "mail",
            write: false,
            description: "List latest emails in the user's inbox.",
            parameters: json!({"type":"object","properties":{}}),
        },
        ToolSpec {
            name: "list_chat_rooms",
            app: "chat",
            write: false,
            description: "List chat rooms with unread counts and recent previews.",
            parameters: json!({"type":"object","properties":{}}),
        },
    ]
}

fn read_specs() -> Vec<ToolSpec> {
    let mut specs = file_read_specs();
    specs.extend(suite_read_specs());
    specs
}

fn write_specs() -> Vec<ToolSpec> {
    vec![
        ToolSpec {
            name: "add_slide_image",
            app: "office",
            write: true,
            description: "Insert a photo from Drive (image_file_id) into a PowerPoint presentation (file_id) on slide_number.",
            parameters: json!({"type":"object","properties":{"file_id":{"type":"integer"},"image_file_id":{"type":"integer"},"slide_number":{"type":"integer"},"caption":{"type":"string"}},"required":["file_id","image_file_id","slide_number"]}),
        },
        ToolSpec {
            name: "create_issue",
            app: "projects",
            write: true,
            description: "Create a new issue in a project by project_key and summary.",
            parameters: json!({"type":"object","properties":{"project_key":{"type":"string"},"summary":{"type":"string"},"priority":{"type":"integer"}},"required":["project_key","summary"]}),
        },
        ToolSpec {
            name: "send_mail",
            app: "mail",
            write: true,
            description: "Send an email from the user's own mail account.",
            parameters: json!({"type":"object","properties":{"to":{"type":"string"},"subject":{"type":"string"},"body":{"type":"string"}},"required":["to","subject","body"]}),
        },
        ToolSpec {
            name: "send_chat_message",
            app: "chat",
            write: true,
            description: "Send a text message to a chat room by room_id.",
            parameters: json!({"type":"object","properties":{"room_id":{"type":"string"},"body":{"type":"string"}},"required":["room_id","body"]}),
        },
    ]
}

static ALL_SPECS: LazyLock<Vec<ToolSpec>> = LazyLock::new(|| {
    let mut specs = read_specs();
    specs.extend(write_specs());
    specs
});

pub fn allowed_specs(settings: &StoredAiSettings) -> Vec<ToolSpec> {
    ALL_SPECS
        .iter()
        .filter(|spec| settings.is_app_allowed(spec.app))
        .cloned()
        .collect()
}

pub fn spec_of(name: &str) -> Option<&'static ToolSpec> {
    ALL_SPECS.iter().find(|spec| spec.name == name)
}

pub fn describe_pending(name: &str, args: &Value) -> (String, String) {
    match name {
        "add_slide_image" => (
            "Bild in Präsentation einfügen".to_owned(),
            format!(
                "Datei #{} → Folie {} von Präsentation #{}",
                args["image_file_id"].as_i64().unwrap_or(0),
                args["slide_number"].as_i64().unwrap_or(1),
                args["file_id"].as_i64().unwrap_or(0),
            ),
        ),
        "send_mail" => (
            "E-Mail senden".to_owned(),
            format!(
                "An: {} · Betreff: {}",
                args["to"].as_str().unwrap_or(""),
                args["subject"].as_str().unwrap_or(""),
            ),
        ),
        "send_chat_message" => (
            "Chat-Nachricht senden".to_owned(),
            format!(
                "Raum {}: {}",
                args["room_id"].as_str().unwrap_or(""),
                args["body"]
                    .as_str()
                    .unwrap_or("")
                    .chars()
                    .take(80)
                    .collect::<String>(),
            ),
        ),
        "create_issue" => (
            "Aufgabe erstellen".to_owned(),
            format!(
                "[{}] {}",
                args["project_key"].as_str().unwrap_or(""),
                args["summary"].as_str().unwrap_or(""),
            ),
        ),
        _ => (name.to_owned(), args.to_string()),
    }
}

pub async fn execute(env: &ToolEnv<'_>, name: &str, args: &Value) -> Result<ToolOutcome, String> {
    let result = dispatch(env, name, args).await;
    record_audit(env, name, result.is_ok()).await;
    result
}

async fn record_audit(env: &ToolEnv<'_>, tool: &str, ok: bool) {
    let event = NewAuditEvent {
        actor_id: Some(env.account.user.id),
        actor_name: env.account.user.display_name.clone(),
        action: "ai.tool".to_owned(),
        outcome: if ok {
            AuditOutcome::Ok
        } else {
            AuditOutcome::Fail
        },
        object_type: "ai_assistant".to_owned(),
        object_id: tool.to_owned(),
        object_label: tool.to_owned(),
        ip: String::new(),
        user_agent: "ai".to_owned(),
        details: BTreeMap::new(),
    };
    let _ = env.cloud.identity.audit.record(event).await;
}

async fn dispatch(env: &ToolEnv<'_>, name: &str, args: &Value) -> Result<ToolOutcome, String> {
    match name {
        "search_suite" => tools_files::search_suite(env, args).await,
        "find_photos" => tools_files::find_photos(env, args).await,
        "inspect_office_file" => tools_files::inspect_office(env, args).await,
        "render_slide_preview" => tools_files::render_slide(env, args).await,
        "add_slide_image" => tools_files::add_slide_image(env, args).await,
        _ => tools_suite::dispatch_suite(env, name, args).await,
    }
}
