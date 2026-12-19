use acloud_core::Cloud;
use acloud_core::access::{TargetKind, decide};
use acloud_plugins::{PluginError, PluginManager};
use axum::Extension;
use axum::body::Bytes;
use laravel::http::{StatusCode, header};
use laravel::inertia::{self, props};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::http::handlers::admin_store_views::installed_view;
use crate::http::middleware::zone::{self, ResolvedZone};
use crate::http::{Failure, Result};
use crate::support::Account;

fn map_runtime_response(error: PluginError) -> Result<Response> {
    match error {
        PluginError::ZoneRestricted {
            required_zone,
            zone_label,
        } => Ok(zone::zone_restricted_response(
            "plugin",
            required_zone,
            zone_label,
        )),
        PluginError::CapabilityDenied(msg) => Err(Failure::from(laravel::abort_with(403, msg))),
        PluginError::NotFound(_) => Err(Failure::from(laravel::abort(404))),
        PluginError::FuelExhausted => Err(Failure::from(laravel::abort_with(
            504,
            "plugin execution exceeded fuel limit",
        ))),
        PluginError::Core(err) => Err(Failure::from(err)),
        other => Err(Failure::from(laravel::Error::new(500, other))),
    }
}

pub async fn app_root(
    Authenticated(_account): Authenticated<Account>,
    Params(plugin): Params<String>,
    cloud: Inject<Cloud>,
    Extension(resolved): Extension<ResolvedZone>,
) -> Result<Response> {
    render_app(&plugin, String::new(), &cloud, &resolved).await
}

pub async fn app_path(
    Authenticated(_account): Authenticated<Account>,
    Params((plugin, path)): Params<(String, String)>,
    cloud: Inject<Cloud>,
    Extension(resolved): Extension<ResolvedZone>,
) -> Result<Response> {
    render_app(&plugin, path, &cloud, &resolved).await
}

async fn render_app(
    plugin_id: &str,
    path: String,
    cloud: &Cloud,
    resolved: &ResolvedZone,
) -> Result<Response> {
    if let Some((required_zone, zone_label, _)) = decide(
        &resolved.snapshot,
        &resolved.trust,
        TargetKind::Plugin,
        plugin_id,
    )
    .restriction()
    {
        return Ok(zone::zone_restricted_response(
            plugin_id,
            required_zone.to_owned(),
            zone_label.to_owned(),
        ));
    }
    let record = cloud
        .plugins
        .get_plugin(plugin_id)
        .await?
        .filter(|p| p.enabled)
        .ok_or_else(|| Failure::from(laravel::abort(404)))?;
    let plugin = installed_view(&record, &[]);
    Ok(inertia::render("plugins/App", props! { plugin, path }).into_response())
}

pub async fn action(
    Authenticated(_account): Authenticated<Account>,
    Params(plugin): Params<String>,
    manager: Inject<PluginManager>,
    Extension(resolved): Extension<ResolvedZone>,
    bytes: Bytes,
) -> Result<Response> {
    let body: acloud_api::PluginActionRequest = serde_json::from_slice(&bytes)
        .map_err(|error| Failure::invalid("payload", error.to_string()))?;
    match manager
        .invoke(
            &plugin,
            &body.action,
            &body.payload,
            None,
            &resolved.snapshot,
            &resolved.trust,
        )
        .await
    {
        Ok(resp) => Ok(Json(resp).into_response()),
        Err(error) => map_runtime_response(error),
    }
}

pub async fn webhook(
    Params((plugin, hook)): Params<(String, String)>,
    manager: Inject<PluginManager>,
    Extension(resolved): Extension<ResolvedZone>,
    bytes: Bytes,
) -> Result<Response> {
    let payload: Value = serde_json::from_slice(&bytes).unwrap_or_else(|_| json!({}));
    match manager
        .invoke(
            &plugin,
            &format!("webhook:{hook}"),
            &payload,
            None,
            &resolved.snapshot,
            &resolved.trust,
        )
        .await
    {
        Ok(resp) => Ok(Json(resp).into_response()),
        Err(error) => map_runtime_response(error),
    }
}

pub async fn public_get(
    Params((plugin, path)): Params<(String, String)>,
    cloud: Inject<Cloud>,
    Extension(resolved): Extension<ResolvedZone>,
) -> Result<Response> {
    if let Some((required_zone, zone_label, _)) = decide(
        &resolved.snapshot,
        &resolved.trust,
        TargetKind::Plugin,
        &plugin,
    )
    .restriction()
    {
        return Ok(zone::zone_restricted_response(
            &plugin,
            required_zone.to_owned(),
            zone_label.to_owned(),
        ));
    }
    let record = cloud
        .plugins
        .get_plugin(&plugin)
        .await?
        .filter(|p| p.enabled)
        .ok_or_else(|| Failure::from(laravel::abort(404)))?;
    let view = installed_view(&record, &[]);
    let data = json!({});
    Ok(inertia::render("plugins/Public", props! { plugin => view, path, data }).into_response())
}

pub async fn public_post(
    Params((plugin, path)): Params<(String, String)>,
    manager: Inject<PluginManager>,
    Extension(resolved): Extension<ResolvedZone>,
    bytes: Bytes,
) -> Result<Response> {
    let payload: Value = serde_json::from_slice(&bytes).unwrap_or_else(|_| json!({}));
    match manager
        .invoke(
            &plugin,
            &format!("public:{path}"),
            &payload,
            None,
            &resolved.snapshot,
            &resolved.trust,
        )
        .await
    {
        Ok(resp) => Ok(Json(resp).into_response()),
        Err(error) => map_runtime_response(error),
    }
}

pub async fn asset(
    Params((plugin, version, file)): Params<(String, String, String)>,
    manager: Inject<PluginManager>,
) -> Result<Response> {
    let bytes = manager
        .read_asset(&plugin, &version, &file)
        .await
        .map_err(|_| Failure::from(laravel::abort(404)))?;
    let mime = asset_mime(&file);
    let mut response = Response::new((StatusCode::OK, bytes));
    if let Ok(ct) = laravel::http::HeaderValue::from_str(mime) {
        response.headers_mut().insert(header::CONTENT_TYPE, ct);
    }
    response.headers_mut().insert(
        header::CACHE_CONTROL,
        laravel::http::HeaderValue::from_static("public, max-age=31536000, immutable"),
    );
    response.headers_mut().insert(
        header::CONTENT_SECURITY_POLICY,
        laravel::http::HeaderValue::from_static(
            "sandbox allow-scripts; default-src 'self'; style-src 'self' 'unsafe-inline'",
        ),
    );
    Ok(response)
}

fn asset_mime(path: &str) -> &'static str {
    match path.rsplit('.').next().unwrap_or_default() {
        "js" | "mjs" => "application/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "html" => "text/html; charset=utf-8",
        "svg" => "image/svg+xml",
        "json" => "application/json; charset=utf-8",
        "png" => "image/png",
        "webp" => "image/webp",
        "wasm" => "application/wasm",
        _ => "application/octet-stream",
    }
}
