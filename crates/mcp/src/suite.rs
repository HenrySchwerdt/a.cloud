use acloud_core::home::Reader;
use acloud_core::search::{Kind, Mode, Request};
use serde_json::{Value, json};

use crate::args::Args;
use crate::ctx::{Ctx, describe};
use crate::outcome::{Done, Outcome};
use crate::untrusted;

const MAX_SUITE_HITS: usize = 30;
const MAX_PHOTOS: usize = 25;

pub async fn search_suite(ctx: &Ctx<'_>, args: &Args<'_>) -> Outcome {
    let query = args.text("query")?;
    let limit = usize::try_from(args.opt_int("limit")?.unwrap_or(15).clamp(1, 30))
        .unwrap_or(MAX_SUITE_HITS);
    let kinds = args
        .opt_text("kind")?
        .and_then(Kind::parse)
        .map_or_else(Vec::new, |k| vec![k]);
    let answer = ctx
        .cloud
        .search
        .search(&Request {
            user: ctx.user(),
            query: query.to_owned(),
            kinds,
            mode: Mode::Full,
            limit,
            offset: 0,
            after: None,
            before: None,
            within: None,
            now: acloud_core::secret::unix_now(),
        })
        .await?;
    let hits: Vec<Value> = answer
        .groups
        .into_iter()
        .flat_map(|g| g.hits)
        .take(limit)
        .map(|h| {
            json!({
                "kind": h.kind.name(),
                "id": h.id,
                "title": h.title,
                "path": h.path,
                "snippet": h.snippet.map(|s| s.text),
            })
        })
        .collect();
    Ok(Done {
        text: format!("{} suite matches. {}", hits.len(), untrusted::names_note()),
        data: json!({"items": hits}),
        audit: format!("suite search ({} chars)", query.chars().count()),
    })
}

pub async fn find_photos(ctx: &Ctx<'_>, args: &Args<'_>) -> Outcome {
    let query = args.opt_text("query")?.unwrap_or("");
    let limit =
        usize::try_from(args.opt_int("limit")?.unwrap_or(15).clamp(1, 25)).unwrap_or(MAX_PHOTOS);
    let found = ctx.cloud.files.search(ctx.user(), query, 200).await?;
    let mut photos = Vec::new();
    for entry in found {
        if photos.len() >= limit {
            break;
        }
        if !entry.node.is_dir
            && entry.node.mime.starts_with("image/")
            && ctx.cloud.agents.allows(ctx.session, entry.node.id).await?
        {
            photos.push(describe(&entry));
        }
    }
    Ok(Done {
        text: format!("{} photos found. {}", photos.len(), untrusted::names_note()),
        data: json!({"items": photos}),
        audit: format!("photo search ({} hits)", photos.len()),
    })
}

pub async fn list_today_events(ctx: &Ctx<'_>, _args: &Args<'_>) -> Outcome {
    let tz = ctx
        .cloud
        .profiles
        .time_zone(ctx.user())
        .await
        .unwrap_or_default();
    let parts = ctx
        .cloud
        .home
        .read(Reader {
            id: ctx.user(),
            is_admin: false,
            time_zone: (!tz.is_empty()).then_some(tz.as_str()),
        })
        .await;
    let events: Vec<Value> = parts
        .events
        .map(|group| {
            group
                .items
                .into_iter()
                .map(|e| {
                    json!({
                        "title": e.title,
                        "startMs": e.start_ms,
                        "endMs": e.end_ms,
                        "allDay": e.all_day,
                        "location": e.location,
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    Ok(Done {
        text: format!("{} events today.", events.len()),
        data: json!({"items": events}),
        audit: format!("listed {} events", events.len()),
    })
}

pub async fn list_wiki_spaces(ctx: &Ctx<'_>, args: &Args<'_>) -> Outcome {
    let query = args.opt_text("query")?.unwrap_or("");
    let spaces = ctx.cloud.wiki.spaces(ctx.user(), query, false).await?;
    let items: Vec<Value> = spaces
        .into_iter()
        .take(50)
        .map(|s| {
            json!({
                "id": s.id,
                "key": s.key,
                "name": s.name,
                "description": s.description,
            })
        })
        .collect();
    Ok(Done {
        text: format!("{} wiki spaces.", items.len()),
        data: json!({"items": items}),
        audit: format!("listed {} wiki spaces", items.len()),
    })
}

pub async fn read_wiki_page(ctx: &Ctx<'_>, args: &Args<'_>) -> Outcome {
    let id = args.int("page_id")?;
    let page = ctx.cloud.wiki.page(ctx.user(), id).await?;
    let plain = extract_plain_text(&page.doc);
    let wrapped = untrusted::wrap(&page.title, page.id, false, &plain);
    Ok(Done {
        text: format!("{}: {}", page.title, wrapped),
        data: json!({
            "id": page.id,
            "spaceId": page.space_id,
            "title": page.title,
            "content": wrapped,
        }),
        audit: format!("read wiki page {id}"),
    })
}

pub async fn list_my_issues(ctx: &Ctx<'_>, _args: &Args<'_>) -> Outcome {
    let work = ctx.cloud.projects.work(ctx.user()).await?;
    let items: Vec<Value> = work
        .assigned
        .into_iter()
        .take(30)
        .map(|i| {
            json!({
                "key": i.key,
                "projectKey": i.project_key,
                "summary": i.summary,
                "priority": i.priority,
                "dueDate": i.due_date,
            })
        })
        .collect();
    Ok(Done {
        text: format!("{} assigned issues.", items.len()),
        data: json!({"items": items}),
        audit: format!("listed {} issues", items.len()),
    })
}

fn extract_plain_text(doc: &Value) -> String {
    let mut out = String::new();
    collect_text(doc, &mut out);
    out
}

fn collect_text(value: &Value, out: &mut String) {
    match value {
        Value::Object(map) => {
            if let Some(Value::String(text)) = map.get("text") {
                out.push_str(text);
            }
            if let Some(Value::Array(content)) = map.get("content") {
                for item in content {
                    collect_text(item, out);
                }
                if !out.ends_with('\n') && !out.is_empty() {
                    out.push('\n');
                }
            }
        }
        Value::Array(items) => {
            for item in items {
                collect_text(item, out);
            }
        }
        _ => {}
    }
}
