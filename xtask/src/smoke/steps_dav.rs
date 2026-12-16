use super::steps::status_error;
use super::{Context, checksum, expect, unique};
use crate::error::{Error, Result};

const CHUNKS: usize = 3;
const PROPFIND_BODY: &str = "<?xml version=\"1.0\"?><d:propfind xmlns:d=\"DAV:\"><d:prop><d:getetag/><d:getcontentlength/></d:prop></d:propfind>";

pub fn ocs(context: &mut Context) -> Result<()> {
    let headers = [("OCS-APIRequest", "true"), ("Accept", "application/json")];
    let capabilities = context.sync.send(
        "GET",
        "/ocs/v2.php/cloud/capabilities?format=json",
        &headers,
        Vec::new(),
    )?;
    expect(capabilities.status == 200, || {
        status_error("OCS capabilities", &capabilities)
    })?;
    expect(
        capabilities.json()?["ocs"]["meta"]["statuscode"] == 200,
        || "capabilities statuscode is not 200".to_owned(),
    )?;
    let user = context.sync.send(
        "GET",
        "/ocs/v1.php/cloud/user?format=json",
        &headers,
        Vec::new(),
    )?;
    expect(user.status == 200, || status_error("OCS cloud/user", &user))?;
    let id = user.json()?["ocs"]["data"]["id"]
        .as_str()
        .map(str::to_owned);
    expect(id.as_deref() == Some(context.user.as_str()), || {
        format!("OCS user id {id:?} is not {}", context.user)
    })
}

pub fn propfind(context: &mut Context) -> Result<()> {
    let path = format!(
        "/remote.php/dav/files/{}/{}/",
        context.user, context.folder_name
    );
    let headers = [("Depth", "1"), ("Content-Type", "application/xml")];
    let reply = context.sync.send(
        "PROPFIND",
        &path,
        &headers,
        PROPFIND_BODY.as_bytes().to_vec(),
    )?;
    expect(reply.status == 207, || status_error("PROPFIND", &reply))?;
    let text = String::from_utf8_lossy(&reply.body);
    expect(text.contains("blob.bin"), || {
        "PROPFIND depth 1 does not list blob.bin".to_owned()
    })
}

pub fn chunked_upload(context: &mut Context) -> Result<()> {
    let upload = format!(
        "/remote.php/dav/uploads/{}/xtask-{}",
        context.user,
        unique()
    );
    let target = format!(
        "/remote.php/dav/files/{}/{}/chunked.bin",
        context.user, context.folder_name
    );
    let destination = format!("{}{target}", context.sync.base());
    let total = context.payload.len().to_string();
    let headers = [
        ("Destination", destination.as_str()),
        ("OC-Total-Length", total.as_str()),
    ];
    let made = context.sync.send("MKCOL", &upload, &headers, Vec::new())?;
    expect(made.status == 201, || {
        status_error("MKCOL chunk directory", &made)
    })?;
    let size = context.payload.len() / CHUNKS;
    for (index, chunk) in context.payload.chunks(size).enumerate() {
        let path = format!("{upload}/{:05}", index + 1);
        let put = context.sync.send(
            "PUT",
            &path,
            &[("OC-Total-Length", total.as_str())],
            chunk.to_vec(),
        )?;
        expect(put.status == 201 || put.status == 204, || {
            status_error("PUT chunk", &put)
        })?;
    }
    let assembled = context
        .sync
        .send("MOVE", &format!("{upload}/.file"), &headers, Vec::new())?;
    expect(assembled.status == 201 || assembled.status == 204, || {
        status_error("MOVE .file", &assembled)
    })?;
    let download = context.sync.send("GET", &target, &[], Vec::new())?;
    expect(download.status == 200, || {
        status_error("GET assembled file", &download)
    })?;
    expect(
        checksum(&download.body) == checksum(&context.payload),
        || "assembled file differs from the chunks".to_owned(),
    )
}

pub fn login_flow(context: &mut Context) -> Result<()> {
    let started = context.guest.send(
        "POST",
        "/index.php/login/v2",
        &[("User-Agent", "Mozilla/5.0 (xtask smoke) mirall/3.0")],
        Vec::new(),
    )?;
    expect(started.status == 200, || {
        status_error("POST /index.php/login/v2", &started)
    })?;
    let flow = started.json()?;
    let field = |value: &serde_json::Value, what: &str| {
        value
            .as_str()
            .map(str::to_owned)
            .ok_or_else(|| Error::new(format!("login flow has no {what}")))
    };
    let login = field(&flow["login"], "`login` url")?;
    let poll_token = field(&flow["poll"]["token"], "poll.token")?;
    let endpoint = field(&flow["poll"]["endpoint"], "poll.endpoint")?;
    let flow_token = login.trim_end_matches('/').rsplit('/').next().unwrap_or("");
    approve(context, flow_token)?;
    let credentials = poll(context, &endpoint, &poll_token)?;
    list_files_with(context, &credentials)
}

struct Credentials {
    login_name: String,
    secret: String,
}

fn approve(context: &mut Context, flow_token: &str) -> Result<()> {
    let path = format!("/login/flow/{flow_token}");
    let page = context.browser.page(&path)?;
    expect(page.status == 200, || {
        status_error("GET /login/flow/{token}", &page)
    })?;
    let granted = context
        .browser
        .visit("POST", &path, &serde_json::json!({}))?;
    expect(granted.is_success_or_redirect(), || {
        status_error("POST /login/flow/{token}", &granted)
    })
}

fn poll(context: &mut Context, endpoint: &str, poll_token: &str) -> Result<Credentials> {
    let headers = [("Content-Type", "application/x-www-form-urlencoded")];
    let body = format!("token={poll_token}").into_bytes();
    let polled = context.guest.send("POST", endpoint, &headers, body)?;
    expect(polled.status == 200, || {
        status_error("poll login flow", &polled)
    })?;
    let creds = polled.json()?;
    let secret = creds["appPassword"]
        .as_str()
        .ok_or_else(|| Error::new("poll answer has no appPassword"))?
        .to_owned();
    let login_name = creds["loginName"]
        .as_str()
        .unwrap_or(&context.user)
        .to_owned();
    Ok(Credentials { login_name, secret })
}

fn list_files_with(context: &Context, credentials: &Credentials) -> Result<()> {
    let mut client = super::http::Client::new(context.sync.base());
    client.use_basic_auth(&credentials.login_name, &credentials.secret);
    let path = format!("/remote.php/dav/files/{}/", credentials.login_name);
    let listing = client.send(
        "PROPFIND",
        &path,
        &[("Depth", "0")],
        PROPFIND_BODY.as_bytes().to_vec(),
    )?;
    expect(listing.status == 207, || {
        status_error("PROPFIND with the flow's app password", &listing)
    })
}
