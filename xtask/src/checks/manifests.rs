use crate::error::{Error, Result};
use crate::repo::Repo;
use std::collections::BTreeMap;

pub struct Row {
    pub dir: String,
    pub allowed: Vec<String>,
}

pub struct Dependency {
    pub name: String,
    pub target_dir: Option<String>,
    pub line: usize,
}

pub fn read_table(repo: &Repo) -> Result<Option<Vec<Row>>> {
    let Some(text) = repo.read("AGENTS.md")? else {
        return Ok(None);
    };
    let cells: Vec<Vec<&str>> = text
        .lines()
        .filter(|line| line.trim_start().starts_with('|'))
        .map(|line| {
            line.trim()
                .trim_matches('|')
                .split('|')
                .map(str::trim)
                .collect()
        })
        .filter(|cells: &Vec<&str>| cells.len() >= 3 && cells[0].starts_with('`'))
        .collect();
    let dirs: Vec<String> = cells.iter().map(|c| backticked(c[0]).remove(0)).collect();
    let rows = cells
        .iter()
        .map(|c| Row {
            dir: backticked(c[0]).remove(0),
            allowed: backticked(c[2])
                .iter()
                .filter_map(|name| dirs.iter().find(|d| d.rsplit('/').next() == Some(name)))
                .cloned()
                .collect(),
        })
        .collect();
    Ok(Some(rows))
}

fn backticked(cell: &str) -> Vec<String> {
    cell.split('`')
        .skip(1)
        .step_by(2)
        .map(str::to_owned)
        .collect()
}

pub fn package_name(manifest: &toml::Table) -> Option<String> {
    manifest
        .get("package")?
        .get("name")?
        .as_str()
        .map(str::to_owned)
}

pub fn parse(repo: &Repo, dir: &str) -> Result<Option<(String, toml::Table)>> {
    let rel = format!("{dir}/Cargo.toml");
    let Some(text) = repo.read(&rel)? else {
        return Ok(None);
    };
    let table = text
        .parse::<toml::Table>()
        .map_err(|e| Error::new(format!("{rel}: {e}")))?;
    Ok(Some((text, table)))
}

pub fn workspace_paths(repo: &Repo) -> Result<BTreeMap<String, String>> {
    let mut paths = BTreeMap::new();
    let Some((_, root)) = parse(repo, ".")? else {
        return Ok(paths);
    };
    let deps = root
        .get("workspace")
        .and_then(|w| w.get("dependencies"))
        .and_then(toml::Value::as_table);
    for (name, value) in deps.into_iter().flatten() {
        if let Some(path) = value.get("path").and_then(toml::Value::as_str) {
            paths.insert(name.clone(), normalize(path));
        }
    }
    Ok(paths)
}

pub fn dependencies(
    text: &str,
    manifest: &toml::Table,
    dir: &str,
    workspace: &BTreeMap<String, String>,
) -> Vec<Dependency> {
    let mut found = Vec::new();
    for section in ["dependencies", "dev-dependencies", "build-dependencies"] {
        let Some(table) = manifest.get(section).and_then(toml::Value::as_table) else {
            continue;
        };
        for (name, value) in table {
            let target = value
                .get("path")
                .and_then(toml::Value::as_str)
                .map(|p| normalize(&format!("{dir}/{p}")))
                .or_else(|| workspace.get(name).cloned());
            found.push(Dependency {
                name: name.clone(),
                target_dir: target,
                line: key_line(text, name),
            });
        }
    }
    found
}

pub fn key_line(text: &str, key: &str) -> usize {
    text.lines()
        .position(|line| {
            let line = line.trim_start();
            line.starts_with(key) && line[key.len()..].trim_start().starts_with(['=', '.'])
        })
        .map_or(1, |index| index + 1)
}

pub fn normalize(path: &str) -> String {
    let mut parts: Vec<&str> = Vec::new();
    for part in path.split('/') {
        match part {
            "" | "." => {}
            ".." => {
                parts.pop();
            }
            other => parts.push(other),
        }
    }
    parts.join("/")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testkit::fixture;

    #[test]
    fn normalize_resolves_dots() {
        assert_eq!(normalize("crates/dav/../core"), "crates/core");
        assert_eq!(normalize("./server"), "server");
    }

    #[test]
    fn table_rows_map_allowed_names_to_directories() {
        let md = "| Path | Owns | May depend on |\n| --- | --- | --- |\n| `crates/core` | x | nothing of ours |\n| `crates/dav` | x | `core` |\n| `web` | x | generated types from `api` |\n";
        let dir = fixture(&[("AGENTS.md", md)]);
        let rows = read_table(&Repo::new(dir.path())).unwrap().unwrap();
        assert_eq!(rows.len(), 3);
        assert_eq!(rows[1].allowed, ["crates/core"]);
        assert!(rows[0].allowed.is_empty());
    }

    #[test]
    fn key_line_finds_dotted_and_plain_keys() {
        let text = "[dependencies]\nserde.workspace = true\nacloud-core = { path = \"x\" }\n";
        assert_eq!(key_line(text, "serde"), 2);
        assert_eq!(key_line(text, "acloud-core"), 3);
    }
}
