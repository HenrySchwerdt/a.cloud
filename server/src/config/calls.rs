use laravel::config::Section;

const MIN_SECRET_LENGTH: usize = 32;

#[derive(Clone, Debug, Section)]
pub struct CallsConfig {
    #[env("LIVEKIT_URL")]
    pub url: Option<String>,
    #[env("LIVEKIT_API_KEY")]
    pub api_key: Option<String>,
    #[env("LIVEKIT_API_SECRET")]
    pub api_secret: Option<String>,
}

fn present(value: &Option<String>) -> Option<&str> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|text| !text.is_empty())
}

pub struct LiveKit<'a> {
    pub url: &'a str,
    pub api_key: &'a str,
    pub api_secret: &'a str,
}

impl CallsConfig {
    pub fn livekit(&self) -> Option<LiveKit<'_>> {
        Some(LiveKit {
            url: present(&self.url)?,
            api_key: present(&self.api_key)?,
            api_secret: present(&self.api_secret)?,
        })
    }

    pub fn enabled(&self) -> bool {
        self.livekit().is_some()
    }

    pub fn connect_sources(&self) -> Vec<String> {
        let Some(url) = present(&self.url) else {
            return Vec::new();
        };
        let Some((scheme, rest)) = url.split_once("://") else {
            return Vec::new();
        };
        let host = rest.split('/').next().unwrap_or(rest);
        let secure = if scheme == "ws" { "http" } else { "https" };
        vec![format!("{scheme}://{host}"), format!("{secure}://{host}")]
    }

    pub fn problems(&self) -> Vec<String> {
        let Some(url) = present(&self.url) else {
            return Vec::new();
        };
        let mut problems = Vec::new();
        if !(url.starts_with("wss://") || url.starts_with("ws://")) {
            problems.push("LIVEKIT_URL must look like wss://meet.example.com".to_owned());
        }
        if present(&self.api_key).is_none() {
            problems.push("LIVEKIT_API_KEY is missing, calls need it with LIVEKIT_URL".to_owned());
        }
        match present(&self.api_secret) {
            None => problems
                .push("LIVEKIT_API_SECRET is missing, calls need it with LIVEKIT_URL".to_owned()),
            Some(secret) if secret.len() < MIN_SECRET_LENGTH => problems.push(format!(
                "LIVEKIT_API_SECRET must have at least {MIN_SECRET_LENGTH} characters"
            )),
            Some(_) => {}
        }
        problems
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config(url: &str, key: &str, secret: &str) -> CallsConfig {
        let option = |text: &str| Some(text.to_owned()).filter(|text| !text.is_empty());
        CallsConfig {
            url: option(url),
            api_key: option(key),
            api_secret: option(secret),
        }
    }

    #[test]
    fn calls_are_off_unless_everything_is_set() {
        assert!(!config("", "", "").enabled());
        assert!(!config("wss://meet.example.com", "key", "").enabled());
        assert!(config("wss://meet.example.com", "key", &"s".repeat(32)).enabled());
    }

    #[test]
    fn explains_half_finished_settings() {
        assert!(config("", "", "").problems().is_empty());
        let problems = config("https://meet.example.com", "key", "short")
            .problems()
            .join("\n");
        assert!(problems.contains("wss://"));
        assert!(problems.contains("32 characters"));
        assert!(
            config("wss://m.example.com", "", "")
                .problems()
                .join("")
                .contains("LIVEKIT_API_KEY is missing")
        );
    }

    #[test]
    fn the_browser_may_reach_the_server_over_both_schemes() {
        let sources = config("wss://meet.example.com/path", "k", "s").connect_sources();
        assert_eq!(
            sources,
            ["wss://meet.example.com", "https://meet.example.com"]
        );
    }
}
