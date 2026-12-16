use acloud_core::mail::Mailbox;

use super::command::ListArgs;
use super::connection::{Connection, Handled};
use super::errors::core_reply;
use super::mailboxes::wire_name;
use super::response::{Reply, string};

fn inbox_pattern(mut pattern: Vec<char>) -> Vec<char> {
    let head: String = pattern.iter().take(5).collect();
    let boundary = pattern.get(5).is_none_or(|c| matches!(c, '/' | '*' | '%'));
    if head.eq_ignore_ascii_case("INBOX") && boundary {
        for (slot, letter) in pattern.iter_mut().zip("INBOX".chars()) {
            *slot = letter;
        }
    }
    pattern
}

pub fn matches(pattern: &[char], name: &[char]) -> bool {
    match pattern.split_first() {
        None => name.is_empty(),
        Some(('*', rest)) => (0..=name.len()).any(|skip| matches(rest, &name[skip..])),
        Some(('%', rest)) => {
            let limit = name.iter().position(|&c| c == '/').unwrap_or(name.len());
            (0..=limit).any(|skip| matches(rest, &name[skip..]))
        }
        Some((c, rest)) => name.first() == Some(c) && matches(rest, &name[1..]),
    }
}

fn attributes(mailbox: &Mailbox, all: &[Mailbox]) -> Vec<String> {
    let mut attrs = Vec::new();
    let prefix = format!("{}/", mailbox.name);
    let has_children = all.iter().any(|other| other.name.starts_with(&prefix));
    attrs.push(
        if has_children {
            "\\HasChildren"
        } else {
            "\\HasNoChildren"
        }
        .to_owned(),
    );
    if let Some(use_attr) = mailbox
        .role()
        .and_then(acloud_core::mail::Role::special_use)
    {
        attrs.push(use_attr.to_owned());
    }
    if mailbox.is_subscribed {
        attrs.push("\\Subscribed".to_owned());
    }
    attrs
}

fn list_line(keyword: &str, attrs: &[String], mailbox: &Mailbox) -> Vec<u8> {
    let mut line = format!("* {keyword} ({}) \"/\" ", attrs.join(" ")).into_bytes();
    string(&mut line, wire_name(&mailbox.name).as_bytes());
    line.extend_from_slice(b"\r\n");
    line
}

impl Connection {
    pub async fn cmd_list(&mut self, args: &ListArgs) -> Handled {
        let all = match self.ctx.cloud.mail.mailboxes(self.uid()).await {
            Ok(all) => all,
            Err(error) => return Ok(core_reply(&error)),
        };
        if args.patterns.iter().all(String::is_empty) && args.reference.is_empty() {
            self.out
                .extend_from_slice(b"* LIST (\\Noselect) \"/\" \"\"\r\n");
            return Ok(Reply::ok("LIST completed"));
        }
        let reference: Vec<char> = args.reference.chars().collect();
        let patterns: Vec<Vec<char>> = args
            .patterns
            .iter()
            .map(|pattern| {
                let joined: Vec<char> = reference
                    .iter()
                    .chain(pattern.chars().collect::<Vec<_>>().iter())
                    .copied()
                    .collect();
                inbox_pattern(joined)
            })
            .collect();
        let mut selected: Vec<&Mailbox> = all
            .iter()
            .filter(|mailbox| {
                let name: Vec<char> = mailbox.name.chars().collect();
                patterns.iter().any(|pattern| matches(pattern, &name))
            })
            .filter(|mailbox| !args.subscribed_only || mailbox.is_subscribed)
            .filter(|mailbox| {
                !args.special_use_only
                    || mailbox
                        .role()
                        .and_then(acloud_core::mail::Role::special_use)
                        .is_some()
            })
            .collect();
        selected.sort_by(|a, b| a.name.cmp(&b.name));
        for mailbox in selected {
            let mut attrs = attributes(mailbox, &all);
            if !args.return_subscribed && !args.subscribed_only && !args.extended {
                attrs.retain(|attr| attr != "\\Subscribed");
            }
            self.out
                .extend_from_slice(&list_line("LIST", &attrs, mailbox));
            if let Some(items) = &args.return_status {
                match self.status_line(mailbox, items).await {
                    Ok(line) => self.out.extend_from_slice(&line),
                    Err(reply) => return Ok(reply),
                }
            }
        }
        Ok(Reply::ok("LIST completed"))
    }

    pub async fn cmd_lsub(&mut self, reference: &str, pattern: &str) -> Handled {
        let all = match self.ctx.cloud.mail.mailboxes(self.uid()).await {
            Ok(all) => all,
            Err(error) => return Ok(core_reply(&error)),
        };
        let full: Vec<char> = reference.chars().chain(pattern.chars()).collect();
        let mut selected: Vec<&Mailbox> = all
            .iter()
            .filter(|mailbox| mailbox.is_subscribed)
            .filter(|mailbox| matches(&full, &mailbox.name.chars().collect::<Vec<_>>()))
            .collect();
        selected.sort_by(|a, b| a.name.cmp(&b.name));
        for mailbox in selected {
            self.out.extend_from_slice(&list_line("LSUB", &[], mailbox));
        }
        Ok(Reply::ok("LSUB completed"))
    }
}
