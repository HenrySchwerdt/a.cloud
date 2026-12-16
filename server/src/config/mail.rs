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
        problems
    }
}
