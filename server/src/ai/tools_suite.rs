use acloud_core::home::Reader;
use acloud_core::projects::model::NewIssue;
use acloud_mail::web::{Outgoing, recipient};
use serde_json::{Value, json};

use crate::ai::tools::{ToolEnv, ToolOutcome};
use crate::support::suite;

pub async fn dispatch_suite(
    env: &ToolEnv<'_>,
    name: &str,
    args: &Value,
) -> Result<ToolOutcome, String> {
    match name {
        "list_today_events" => today_events(env).await,
        "list_my_issues" => my_issues(env).await,
        "create_issue" => create_issue(env, args).await,
        "list_wiki_spaces" => wiki_spaces(env, args).await,
        "list_mail_inbox" => mail_inbox(env).await,
        "send_mail" => send_mail(env, args).await,
        "list_chat_rooms" => chat_rooms(env).await,
        "send_chat_message" => send_chat(env, args).await,
        _ => Err(format!("unknown tool {name}")),
    }
}

async fn today_events(env: &ToolEnv<'_>) -> Result<ToolOutcome, String> {
    let tz = env
        .cloud
        .profiles
        .time_zone(env.account.user.id)
        .await
        .unwrap_or_default();
    let parts = env
        .cloud
        .home
        .read(Reader {
            id: env.account.user.id,
            is_admin: env.account.user.is_admin,
            time_zone: (!tz.is_empty()).then_some(tz.as_str()),
        })
        .await;
    let items: Vec<Value> = parts
        .events
        .map(|e| {
            e.items
                .into_iter()
                .map(|ev| {
                    json!({
                        "title": ev.title,
                        "startMs": ev.start_ms,
                        "endMs": ev.end_ms,
                        "location": ev.location,
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    Ok(ToolOutcome {
        summary: format!("{} Termine heute", items.len()),
        content: serde_json::to_string(&items).unwrap_or_default(),
        images: Vec::new(),
    })
}

async fn my_issues(env: &ToolEnv<'_>) -> Result<ToolOutcome, String> {
    let work = env
        .cloud
        .projects
        .work(env.account.user.id)
        .await
        .map_err(|e| e.to_string())?;
    let items: Vec<Value> = work
        .assigned
        .into_iter()
        .take(25)
        .map(|i| {
            json!({
                "key": i.key,
                "projectKey": i.project_key,
                "summary": i.summary,
                "priority": i.priority,
            })
        })
        .collect();
    Ok(ToolOutcome {
        summary: format!("{} zugewiesene Aufgaben", items.len()),
        content: serde_json::to_string(&items).unwrap_or_default(),
        images: Vec::new(),
    })
}

async fn create_issue(env: &ToolEnv<'_>, args: &Value) -> Result<ToolOutcome, String> {
    let key = args["project_key"].as_str().ok_or("missing project_key")?;
    let summary = args["summary"].as_str().ok_or("missing summary")?;
    let priority = args["priority"]
        .as_i64()
        .and_then(|v| i32::try_from(v).ok());
    let project_id = env
        .cloud
        .projects
        .project_of_key(env.account.user.id, key)
        .await
        .map_err(|e| e.to_string())?;
    let config = env
        .cloud
        .projects
        .config(env.account.user.id, project_id)
        .await
        .map_err(|e| e.to_string())?;
    let type_id = config
        .types
        .first()
        .map(|item| item.id)
        .ok_or_else(|| "project has no issue types".to_owned())?;
    let created = env
        .cloud
        .projects
        .create_issue(
            env.account.user.id,
            project_id,
            &NewIssue {
                type_id,
                summary: summary.to_owned(),
                description: None,
                status_id: None,
                priority,
                assignee_id: Some(env.account.user.id),
                due_date: None,
                points: None,
                parent_id: None,
                sprint_id: None,
                labels: Vec::new(),
                component_ids: Vec::new(),
                version_ids: Vec::new(),
            },
        )
        .await
        .map_err(|e| e.to_string())?;
    Ok(ToolOutcome {
        summary: format!("Aufgabe {} erstellt", created.issue.key),
        content: json!({"key": created.issue.key, "summary": created.issue.summary}).to_string(),
        images: Vec::new(),
    })
}

async fn wiki_spaces(env: &ToolEnv<'_>, args: &Value) -> Result<ToolOutcome, String> {
    let query = args["query"].as_str().unwrap_or("");
    let spaces = env
        .cloud
        .wiki
        .spaces(env.account.user.id, query, false)
        .await
        .map_err(|e| e.to_string())?;
    let items: Vec<Value> = spaces
        .into_iter()
        .take(30)
        .map(|s| json!({"id": s.id, "key": s.key, "name": s.name}))
        .collect();
    Ok(ToolOutcome {
        summary: format!("{} Wiki-Bereiche", items.len()),
        content: serde_json::to_string(&items).unwrap_or_default(),
        images: Vec::new(),
    })
}

async fn mail_inbox(env: &ToolEnv<'_>) -> Result<ToolOutcome, String> {
    let inbox = suite::home_mail(env.cloud, env.account.user.id).await;
    let items: Vec<Value> = inbox
        .map(|m| {
            m.latest
                .into_iter()
                .map(|r| {
                    json!({
                        "threadId": r.thread_id,
                        "from": r.from,
                        "subject": r.subject,
                        "unseen": r.unseen,
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    Ok(ToolOutcome {
        summary: format!("{} aktuelle E-Mails", items.len()),
        content: serde_json::to_string(&items).unwrap_or_default(),
        images: Vec::new(),
    })
}

async fn send_mail(env: &ToolEnv<'_>, args: &Value) -> Result<ToolOutcome, String> {
    let to_raw = args["to"].as_str().ok_or("missing to")?;
    let subject = args["subject"]
        .as_str()
        .ok_or("missing subject")?
        .to_owned();
    let body = args["body"].as_str().ok_or("missing body")?.to_owned();
    let senders = env
        .cloud
        .mail
        .addresses(Some(env.account.user.id))
        .await
        .map_err(|e| e.to_string())?;
    let primary = senders
        .first()
        .ok_or_else(|| "no sender mail address configured".to_owned())?;
    let from = recipient(&format!(
        "{} <{}@{}>",
        env.account.user.display_name, primary.local_part, primary.domain
    ))
    .map_err(|_| "invalid sender address".to_owned())?;
    let to = vec![recipient(to_raw).map_err(|_| "invalid recipient address".to_owned())?];
    let msg = Outgoing {
        from,
        to,
        cc: Vec::new(),
        bcc: Vec::new(),
        subject: subject.clone(),
        body,
        message_id: env.webmail.new_message_id(),
        date: env.webmail.now(),
        in_reply_to: None,
        references: Vec::new(),
        attachments: Vec::new(),
        inline_images: Vec::new(),
    };
    let report = env
        .webmail
        .send(env.account.user.id, &msg)
        .await
        .map_err(|_| "could not send mail".to_owned())?;
    if !report.failed.is_empty() {
        return Err("mail could not be delivered".to_owned());
    }
    Ok(ToolOutcome {
        summary: format!("E-Mail „{subject}“ an {to_raw} gesendet"),
        content: json!({"sent": true, "to": to_raw, "subject": subject}).to_string(),
        images: Vec::new(),
    })
}

async fn chat_rooms(env: &ToolEnv<'_>) -> Result<ToolOutcome, String> {
    let chat = suite::home_chat(env.matrix, env.account.user.id).await;
    let items: Vec<Value> = chat
        .map(|c| {
            c.rooms
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.id,
                        "name": r.name,
                        "unread": r.unread,
                        "preview": r.preview,
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    Ok(ToolOutcome {
        summary: format!("{} Chat-Räume", items.len()),
        content: serde_json::to_string(&items).unwrap_or_default(),
        images: Vec::new(),
    })
}

async fn send_chat(env: &ToolEnv<'_>, args: &Value) -> Result<ToolOutcome, String> {
    let room_id = args["room_id"].as_str().ok_or("missing room_id")?;
    let body = args["body"].as_str().ok_or("missing body")?;
    let actor = env
        .matrix
        .web_session(env.account.user.id, "127.0.0.1")
        .await
        .map_err(|e| format!("{e:?}"))?;
    let txn = acloud_core::secret::random_token(16);
    env.matrix
        .web_send(
            &actor,
            room_id,
            &txn,
            json!({"msgtype": "m.text", "body": body}),
        )
        .await
        .map_err(|e| format!("{e:?}"))?;
    Ok(ToolOutcome {
        summary: format!("Nachricht an Raum {room_id} gesendet"),
        content: json!({"sent": true, "roomId": room_id}).to_string(),
        images: Vec::new(),
    })
}
