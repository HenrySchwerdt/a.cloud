use crate::checks::compat::{self, Compat, PINNED_COMMIT, REPOSITORY};
use crate::error::{Error, Result};
use serde_json::Value;
use std::io::Write;
use std::path::Path;

const API: &str = "https://api.github.com/repos";
const PAGE_SIZE: usize = 100;
const COMPARE_FILE_CAP: usize = 300;

#[derive(Debug, PartialEq, Eq)]
pub struct Change {
    pub path: String,
    pub status: String,
}

pub fn recorded_files(compat: &Compat) -> Vec<String> {
    let mut files: Vec<String> = compat
        .dav
        .iter()
        .chain(&compat.server)
        .flat_map(|entry| entry.upstream.paths())
        .map(|path| path.split(['#', ':']).next().unwrap_or(path).to_owned())
        .collect();
    files.sort();
    files.dedup();
    files
}

pub fn changed(compare_files: &[Value], recorded: &[String]) -> Vec<Change> {
    let mut found = Vec::new();
    for file in compare_files {
        let name = file["filename"].as_str().unwrap_or("");
        let previous = file["previous_filename"].as_str().unwrap_or("");
        let hit = recorded
            .iter()
            .any(|r| matches(r, name) || (!previous.is_empty() && matches(r, previous)));
        if hit {
            found.push(Change {
                path: name.to_owned(),
                status: file["status"].as_str().unwrap_or("modified").to_owned(),
            });
        }
    }
    found
}

fn matches(recorded: &str, changed: &str) -> bool {
    recorded == changed || (recorded.ends_with('/') && changed.starts_with(recorded))
}

struct Github {
    token: Option<String>,
}

impl Github {
    fn get(&self, url: &str) -> Result<Value> {
        let mut request = ureq::get(url)
            .header("User-Agent", "acloud-xtask")
            .header("Accept", "application/vnd.github+json");
        if let Some(token) = &self.token {
            request = request.header("Authorization", &format!("Bearer {token}"));
        }
        let mut response = request.call().map_err(|e| {
            Error::new(format!("GET {url}: {e}; unauthenticated GitHub calls are limited to 60 an hour, set GITHUB_TOKEN"))
        })?;
        response
            .body_mut()
            .read_json()
            .map_err(|e| Error::new(format!("GET {url}: {e}")))
    }

    fn compare_files(&self, base: &str, head: &str) -> Result<(Vec<Value>, String)> {
        let mut files = Vec::new();
        let mut page = 1;
        let mut link = String::new();
        loop {
            let url = format!(
                "{API}/{REPOSITORY}/compare/{base}...{head}?per_page={PAGE_SIZE}&page={page}"
            );
            let body = self.get(&url)?;
            link = body["html_url"].as_str().unwrap_or(&link).to_owned();
            let batch = body["files"].as_array().cloned().unwrap_or_default();
            let done = batch.len() < PAGE_SIZE;
            files.extend(batch);
            if done || files.len() >= COMPARE_FILE_CAP {
                return Ok((files, link));
            }
            page += 1;
        }
    }

    fn touched_since(&self, path: &str, head: &str, since: &str) -> Result<bool> {
        let url =
            format!("{API}/{REPOSITORY}/commits?sha={head}&path={path}&since={since}&per_page=2");
        let commits = self.get(&url)?;
        let newer = commits.as_array().map_or(0, |list| {
            list.iter().filter(|c| c["sha"] != PINNED_COMMIT).count()
        });
        Ok(newer > 0)
    }
}

pub fn run(
    root: &Path,
    git_ref: Option<&str>,
    release: bool,
    out: &mut impl Write,
) -> Result<bool> {
    let text = std::fs::read_to_string(root.join(compat::PATH))
        .map_err(|e| Error::new(format!("{}: {e}", compat::PATH)))?;
    let compat = compat::parse(&text)?;
    let recorded = recorded_files(&compat);
    let github = Github {
        token: std::env::var("GITHUB_TOKEN").ok().filter(|t| !t.is_empty()),
    };
    let head = if release {
        let latest = github.get(&format!("{API}/{REPOSITORY}/releases/latest"))?;
        latest["tag_name"]
            .as_str()
            .ok_or_else(|| Error::new("latest release has no tag_name"))?
            .to_owned()
    } else {
        git_ref.unwrap_or("master").to_owned()
    };
    writeln!(
        out,
        "pinned {REPOSITORY}@{PINNED_COMMIT}, comparing with {head}; {} recorded upstream file(s)",
        recorded.len()
    )?;
    let (files, link) = github.compare_files(PINNED_COMMIT, &head)?;
    let mut changes = changed(&files, &recorded);
    if files.len() >= COMPARE_FILE_CAP {
        writeln!(
            out,
            "the comparison is capped at {COMPARE_FILE_CAP} files, checking each recorded file on its own"
        )?;
        let pinned = github.get(&format!("{API}/{REPOSITORY}/commits/{PINNED_COMMIT}"))?;
        let since = pinned["commit"]["committer"]["date"]
            .as_str()
            .unwrap_or("")
            .to_owned();
        for path in &recorded {
            if github.touched_since(path, &head, &since)? && changes.iter().all(|c| &c.path != path)
            {
                changes.push(Change {
                    path: path.clone(),
                    status: "modified".to_owned(),
                });
            }
        }
    }
    report(&changes, &link, out)
}

fn report(changes: &[Change], link: &str, out: &mut impl Write) -> Result<bool> {
    if changes.is_empty() {
        writeln!(out, "no recorded upstream file changed")?;
        return Ok(true);
    }
    writeln!(out, "{} recorded upstream file(s) changed:", changes.len())?;
    for change in changes {
        writeln!(out, "  {:<9} {}", change.status, change.path)?;
    }
    writeln!(
        out,
        "review {link}, update docs/nextcloud-compat.toml and its tests, then move PINNED_COMMIT."
    )?;
    if let Ok(summary) = std::env::var("GITHUB_STEP_SUMMARY") {
        let lines: String = changes
            .iter()
            .map(|c| format!("- `{}` ({})\n", c.path, c.status))
            .collect();
        std::fs::write(
            summary,
            format!("Nextcloud drift since {PINNED_COMMIT}:\n{lines}"),
        )?;
    }
    Ok(false)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn recorded_files_strip_fragments_and_deduplicate() {
        let text = "[source]\nrepository = \"nextcloud/server\"\ncommit = \"4c37b91eea15cd91536d590997502ed0ae1fbad2\"\n[[dav]]\nbehaviour = \"a\"\nupstream = [\"a.php#L10\", \"b.php:20\"]\ntest = \"x.rs::t\"\n[[server]]\nbehaviour = \"b\"\nupstream = \"a.php\"\ntest = \"x.rs::t\"\n";
        let compat = compat::parse(text).unwrap();
        assert_eq!(recorded_files(&compat), ["a.php", "b.php"]);
    }

    #[test]
    fn only_recorded_files_count_including_renames_and_directories() {
        let files = [
            json!({"filename": "a.php", "status": "modified"}),
            json!({"filename": "other.php", "status": "modified"}),
            json!({"filename": "new/b.php", "previous_filename": "old/b.php", "status": "renamed"}),
            json!({"filename": "lib/dir/x.php", "status": "added"}),
        ];
        let recorded = [
            "a.php".to_owned(),
            "old/b.php".to_owned(),
            "lib/dir/".to_owned(),
        ];
        let found: Vec<(String, String)> = changed(&files, &recorded)
            .into_iter()
            .map(|c| (c.path, c.status))
            .collect();
        assert_eq!(
            found,
            [
                ("a.php".into(), "modified".into()),
                ("new/b.php".into(), "renamed".into()),
                ("lib/dir/x.php".into(), "added".into())
            ]
        );
    }

    #[test]
    fn report_exit_status_follows_changes() {
        let mut out = Vec::new();
        assert!(report(&[], "u", &mut out).unwrap());
        let change = Change {
            path: "a.php".into(),
            status: "modified".into(),
        };
        assert!(!report(&[change], "u", &mut out).unwrap());
        assert!(String::from_utf8(out).unwrap().contains("a.php"));
    }
}
