use acloud_api::AiImageAttachment;
use acloud_core::files::Put;
use acloud_core::search::{Kind, Mode, Request};
use base64::Engine as _;
use base64::engine::general_purpose::STANDARD;
use futures_util::stream;
use serde_json::{Value, json};

use crate::ai::pptx;
use crate::ai::tools::{ToolEnv, ToolOutcome};

pub async fn search_suite(env: &ToolEnv<'_>, args: &Value) -> Result<ToolOutcome, String> {
    let query = args["query"].as_str().unwrap_or("").trim();
    let limit = usize::try_from(args["limit"].as_i64().unwrap_or(12).clamp(1, 25)).unwrap_or(12);
    let kinds = args["kind"]
        .as_str()
        .and_then(Kind::parse)
        .map_or_else(Vec::new, |k| vec![k]);
    let answer = env
        .cloud
        .search
        .search(&Request {
            user: env.account.user.id,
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
        .await
        .map_err(|e| e.to_string())?;
    let hits: Vec<Value> = answer
        .groups
        .into_iter()
        .flat_map(|g| g.hits)
        .take(limit)
        .map(|h| json!({"kind": h.kind.name(), "id": h.id, "title": h.title, "path": h.path}))
        .collect();
    Ok(ToolOutcome {
        summary: format!("{} Treffer für „{query}“", hits.len()),
        content: serde_json::to_string(&hits).unwrap_or_default(),
        images: Vec::new(),
    })
}

pub async fn find_photos(env: &ToolEnv<'_>, args: &Value) -> Result<ToolOutcome, String> {
    let query = args["query"].as_str().unwrap_or("");
    let limit = usize::try_from(args["limit"].as_i64().unwrap_or(10).clamp(1, 20)).unwrap_or(10);
    let found = env
        .cloud
        .files
        .search(env.account.user.id, query, 150)
        .await
        .map_err(|e| e.to_string())?;
    let mut items = Vec::new();
    let mut images = Vec::new();
    for entry in found {
        if items.len() >= limit {
            break;
        }
        if entry.node.is_dir || !entry.node.mime.starts_with("image/") {
            continue;
        }
        items.push(json!({"id": entry.node.id, "name": entry.name, "mime": entry.node.mime, "size": entry.node.size}));
        if images.len() < 3
            && entry.node.size <= 512 * 1024
            && let Some(blob) = entry.node.blob.as_deref()
            && let Ok(path) = env.cloud.files.blobs().path(blob)
            && let Ok(bytes) = tokio::fs::read(path).await
        {
            images.push(AiImageAttachment {
                label: entry.name.clone(),
                data_url: format!("data:{};base64,{}", entry.node.mime, STANDARD.encode(bytes)),
            });
        }
    }
    Ok(ToolOutcome {
        summary: format!("{} Fotos gefunden", items.len()),
        content: serde_json::to_string(&items).unwrap_or_default(),
        images,
    })
}

async fn read_file_bytes(
    env: &ToolEnv<'_>,
    file_id: i64,
) -> Result<(acloud_core::files::Entry, Vec<u8>), String> {
    let entry = env
        .cloud
        .files
        .find(env.account.user.id, file_id)
        .await
        .map_err(|e| e.to_string())?;
    let blob = entry
        .node
        .blob
        .as_deref()
        .filter(|_| !entry.node.is_dir)
        .ok_or_else(|| "target is not a readable file".to_owned())?;
    let path = env
        .cloud
        .files
        .blobs()
        .path(blob)
        .map_err(|e| e.to_string())?;
    let bytes = tokio::fs::read(path).await.map_err(|e| e.to_string())?;
    Ok((entry, bytes))
}

pub async fn inspect_office(env: &ToolEnv<'_>, args: &Value) -> Result<ToolOutcome, String> {
    let file_id = args["file_id"].as_i64().ok_or("missing file_id")?;
    let (entry, bytes) = read_file_bytes(env, file_id).await?;
    let kind = pptx::detect_kind(&entry.name, &entry.node.mime)
        .ok_or_else(|| "unsupported office format".to_owned())?;
    let info = pptx::inspect_office(kind, bytes)?;
    Ok(ToolOutcome {
        summary: format!("{} analysiert", entry.name),
        content: info.to_string(),
        images: Vec::new(),
    })
}

pub async fn render_slide(env: &ToolEnv<'_>, args: &Value) -> Result<ToolOutcome, String> {
    let file_id = args["file_id"].as_i64().ok_or("missing file_id")?;
    let slide = usize::try_from(args["slide_number"].as_i64().unwrap_or(1).max(1)).unwrap_or(1);
    let (entry, bytes) = read_file_bytes(env, file_id).await?;
    let svg_url = pptx::render_slide_svg(bytes, slide)?;
    Ok(ToolOutcome {
        summary: format!("Vorschau Folie {slide} von {}", entry.name),
        content: json!({"file": entry.name, "slideNumber": slide, "previewRendered": true})
            .to_string(),
        images: vec![AiImageAttachment {
            label: format!("{} · Folie {slide}", entry.name),
            data_url: svg_url,
        }],
    })
}

pub async fn add_slide_image(env: &ToolEnv<'_>, args: &Value) -> Result<ToolOutcome, String> {
    let file_id = args["file_id"].as_i64().ok_or("missing file_id")?;
    let image_id = args["image_file_id"]
        .as_i64()
        .ok_or("missing image_file_id")?;
    let slide = usize::try_from(args["slide_number"].as_i64().unwrap_or(1).max(1)).unwrap_or(1);
    let caption = args["caption"].as_str();
    let (deck_entry, deck_bytes) = read_file_bytes(env, file_id).await?;
    let (img_entry, img_bytes) = read_file_bytes(env, image_id).await?;
    let parent_id = deck_entry
        .node
        .parent_id
        .ok_or_else(|| "presentation has no parent folder".to_owned())?;
    let updated = pptx::embed_image_in_pptx(
        &deck_bytes,
        slide,
        &img_bytes,
        &img_entry.node.mime,
        caption,
    )?;
    let preview = pptx::render_slide_svg(updated.clone(), slide).ok();
    let chunks = stream::iter([Ok::<_, std::io::Error>(bytes::Bytes::from(updated))]);
    let blob = env
        .cloud
        .files
        .blobs()
        .store(chunks, None)
        .await
        .map_err(|e| e.to_string())?;
    let put = Put::new(parent_id, &deck_entry.name, blob);
    env.cloud
        .files
        .put(env.account.user.id, put)
        .await
        .map_err(|e| e.to_string())?;
    let images = preview
        .map(|data_url| {
            vec![AiImageAttachment {
                label: format!("{} · Folie {slide}", deck_entry.name),
                data_url,
            }]
        })
        .unwrap_or_default();
    Ok(ToolOutcome {
        summary: format!(
            "{} auf Folie {slide} von {} eingefügt",
            img_entry.name, deck_entry.name
        ),
        content:
            json!({"ok": true, "fileId": file_id, "slideNumber": slide, "image": img_entry.name})
                .to_string(),
        images,
    })
}
