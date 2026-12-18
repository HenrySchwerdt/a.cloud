use std::path::PathBuf;

use laravel::config::Section;

#[derive(Clone, Debug, Section)]
pub struct MailConfig {
    #[env("MAIL_HOSTNAME", default = "localhost")]
    pub hostname: String,
    #[env("MAIL_LISTEN_HOST", default = "0.0.0.0")]
    pub listen_host: String,
    #[env("MAIL_SMTP_PORT", default = 25)]
    pub smtp_port: u16,
    #[env("MAIL_SUBMISSION_PORT", default = 587)]
    pub submission_port: u16,
    #[env("MAIL_SUBMISSIONS_PORT", default = 465)]
    pub submissions_port: u16,
    #[env("MAIL_IMAP_PORT", default = 143)]
    pub imap_port: u16,
    #[env("MAIL_IMAPS_PORT", default = 993)]
    pub imaps_port: u16,
    #[env("MAIL_TLS_CERT")]
    pub tls_cert: Option<PathBuf>,
    #[env("MAIL_TLS_KEY")]
    pub tls_key: Option<PathBuf>,
    #[env("MAIL_DELIVERY_PORT", default = 25)]
    pub delivery_port: u16,
    #[env("MAIL_RELAY_HOST")]
    pub relay_host: Option<String>,
    #[env("MAIL_RELAY_PORT", default = 587)]
    pub relay_port: u16,
    #[env("MAIL_RELAY_USERNAME")]
    pub relay_username: Option<String>,
    #[env("MAIL_RELAY_PASSWORD")]
    pub relay_password: Option<String>,
    #[env("MAIL_MESSAGES_PER_HOUR", default = 100)]
    pub messages_per_hour: u32,
    #[env("MAIL_RECIPIENTS_PER_HOUR", default = 500)]
    pub recipients_per_hour: u32,
}

impl MailConfig {
    pub fn needs_tls(&self) -> bool {
        [
            self.submission_port,
            self.submissions_port,
            self.imap_port,
            self.imaps_port,
        ]
        .iter()
        .any(|port| *port != 0)
    }

    pub fn problems(&self) -> Vec<String> {
        let mut problems = Vec::new();
        if self.hostname.is_empty() || self.hostname.contains(char::is_whitespace) {
            problems.push("MAIL_HOSTNAME must be a host name such as mail.example.com".to_owned());
        }
        if self.tls_cert.is_some() != self.tls_key.is_some() {
            problems.push("MAIL_TLS_CERT and MAIL_TLS_KEY go together".to_owned());
        }
        if self.needs_tls() && self.tls_cert.is_none() {
            problems.push(
                "MAIL_TLS_CERT and MAIL_TLS_KEY are required while the submission or IMAP ports are on; set the ports to 0 to switch them off"
                    .to_owned(),
            );
        }
        let (host, username, password) = (
            present(self.relay_host.as_ref()),
            present(self.relay_username.as_ref()),
            present(self.relay_password.as_ref()),
        );
        if username.is_some() != password.is_some() {
            problems.push("MAIL_RELAY_USERNAME and MAIL_RELAY_PASSWORD go together".to_owned());
        }
        if host.is_none() && username.is_some() {
            problems.push("MAIL_RELAY_USERNAME needs MAIL_RELAY_HOST".to_owned());
        }
        problems
    }

    pub fn relay(&self) -> Option<acloud_mail::outbound::Relay> {
        let host = present(self.relay_host.as_ref())?;
        let login = present(self.relay_username.as_ref())
            .zip(present(self.relay_password.as_ref()))
            .map(|(username, password)| (username.to_owned(), password.to_owned()));
        Some(acloud_mail::outbound::Relay::new(
            host,
            self.relay_port,
            login,
        ))
    }
}

fn present(value: Option<&String>) -> Option<&str> {
    value
        .map(|text| text.trim())
        .filter(|text| !text.is_empty())
}

#[cfg(test)]
mod tests {
    use acloud_mail::outbound::RelayTls;

    use super::MailConfig;

    fn with_relay(host: &str, port: u16, username: &str, password: &str) -> MailConfig {
        let text = |value: &str| Some(value.to_owned());
        MailConfig {
            hostname: "mail.example.org".to_owned(),
            listen_host: "0.0.0.0".to_owned(),
            smtp_port: 25,
            submission_port: 0,
            submissions_port: 0,
            imap_port: 0,
            imaps_port: 0,
            tls_cert: None,
            tls_key: None,
            delivery_port: 25,
            relay_host: text(host),
            relay_port: port,
            relay_username: text(username),
            relay_password: text(password),
            messages_per_hour: 100,
            recipients_per_hour: 500,
        }
    }

    #[test]
    fn empty_relay_variables_mean_direct_delivery() {
        let config = with_relay("", 587, "", "");
        assert!(config.relay().is_none());
        assert!(config.problems().is_empty());
    }

    #[test]
    fn port_465_speaks_tls_at_once_and_other_ports_use_starttls() {
        let implicit = with_relay(
            "email-smtp.eu-central-1.amazonaws.com",
            465,
            "user",
            "secret",
        )
        .relay()
        .expect("relay");
        assert_eq!(implicit.tls, RelayTls::Implicit);
        assert_eq!(
            implicit.login,
            Some(("user".to_owned(), "secret".to_owned()))
        );
        let starttls = with_relay("smtp-relay.brevo.com", 587, "", "")
            .relay()
            .expect("relay");
        assert_eq!(starttls.tls, RelayTls::StartTls);
        assert_eq!(starttls.login, None);
    }

    #[test]
    fn a_half_given_login_is_refused() {
        assert!(
            !with_relay("relay.example.org", 587, "user", "")
                .problems()
                .is_empty()
        );
        assert!(!with_relay("", 587, "user", "secret").problems().is_empty());
    }
}
