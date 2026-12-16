use super::{Context, expect};
use crate::error::{Error, Result};

const EXPECTED_TYPES: [(&str, &str); 6] = [
    (".js", "javascript"),
    (".css", "text/css"),
    (".svg", "image/svg+xml"),
    (".png", "image/png"),
    (".woff2", "font/woff2"),
    (".ico", "icon"),
];

pub fn answer(context: &mut Context) -> Result<()> {
    let page = context.sync.send(
        "GET",
        "/login",
        &[("Accept", "text/html,application/xhtml+xml")],
        Vec::new(),
    )?;
    let html = String::from_utf8_lossy(&page.body).replace("&quot;", "\"");
    let paths = local_references(&html);
    expect(!paths.is_empty(), || {
        "the sign-in page references no asset at all".to_owned()
    })?;
    expect(
        paths.iter().any(|path| path.starts_with("/favicon")),
        || "the sign-in page does not reference the favicon".to_owned(),
    )?;
    for path in paths {
        let reply = context.sync.send("GET", &path, &[], Vec::new())?;
        expect(reply.status == 200, || {
            format!("{path} answered {}", reply.status)
        })?;
        let kind = reply
            .header("content-type")
            .unwrap_or_default()
            .to_lowercase();
        let bare = path.split('?').next().unwrap_or(&path);
        if let Some((_, wanted)) = EXPECTED_TYPES
            .iter()
            .find(|(suffix, _)| bare.ends_with(suffix))
        {
            expect(kind.contains(wanted), || {
                Error::new(format!("{path} came as {kind}, expected {wanted}")).to_string()
            })?;
        }
    }

    Ok(())
}

pub fn local_references(html: &str) -> Vec<String> {
    let mut found = Vec::new();
    for attribute in ["href=\"", "src=\""] {
        let mut rest = html;
        while let Some(at) = rest.find(attribute) {
            rest = &rest[at + attribute.len()..];
            let value = rest.split('"').next().unwrap_or_default();
            let is_local = value.starts_with('/') && !value.starts_with("//");
            let is_asset = value.contains("/build/") || value.starts_with("/favicon");
            if is_local && is_asset && !found.iter().any(|known| known == value) {
                found.push(value.to_owned());
            }
        }
    }

    found
}

#[cfg(test)]
mod tests {
    use super::local_references;

    #[test]
    fn only_local_assets_and_the_favicon_are_collected_once() {
        let html = r#"<link rel="icon" href="/favicon.svg?v=3"><script src="/build/assets/app-1.js"></script><link href="/build/assets/app-1.css"><a href="/login"><script src="https://cdn.example/x.js"></script><script src="/build/assets/app-1.js"></script>"#;

        assert_eq!(
            local_references(html),
            [
                "/favicon.svg?v=3",
                "/build/assets/app-1.css",
                "/build/assets/app-1.js"
            ]
        );
    }
}
