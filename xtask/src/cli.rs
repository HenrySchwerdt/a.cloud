use crate::error::{Error, Result};
use crate::repo::Repo;
use crate::{bench, ci, drift, search_bench, smoke, verify};
use std::io::Write;
use std::path::{Path, PathBuf};

const USAGE: &str = "usage:\n  cargo xtask verify [--only <check>] [--strict] [--root <dir>]\n  cargo xtask ci [--skip-wasm-size] [--skip-engines | --only-engines | --only-editor] [--root <dir>]\n  cargo xtask wasm-size [--root <dir>]\n  cargo xtask smoke <url> [--user <name> --password <secret> | --create-admin]\n  cargo xtask bench <url> --user <name> --password <secret> [--megabytes 512] [--runs 3]\n  cargo xtask search-bench [--chunks 100000]\n  cargo xtask nextcloud-drift [--ref <branch|tag>] [--release]";

pub struct Args {
    pub positional: Vec<String>,
    flags: Vec<(String, Option<String>)>,
}

impl Args {
    pub fn parse(raw: &[String], value_flags: &[&str]) -> Result<Self> {
        let mut positional = Vec::new();
        let mut flags = Vec::new();
        let mut iter = raw.iter();
        while let Some(arg) = iter.next() {
            let Some(name) = arg.strip_prefix("--") else {
                positional.push(arg.clone());
                continue;
            };
            if value_flags.contains(&name) {
                let value = iter
                    .next()
                    .ok_or_else(|| Error::new(format!("--{name} needs a value\n{USAGE}")))?;
                flags.push((name.to_owned(), Some(value.clone())));
            } else {
                flags.push((name.to_owned(), None));
            }
        }
        Ok(Self { positional, flags })
    }

    pub fn value(&self, name: &str) -> Option<&str> {
        self.flags
            .iter()
            .find(|(n, _)| n == name)
            .and_then(|(_, v)| v.as_deref())
    }

    pub fn has(&self, name: &str) -> bool {
        self.flags.iter().any(|(n, _)| n == name)
    }
}

fn ci_scope(args: &Args) -> ci::Scope {
    ci::Scope {
        skip_wasm_size: args.has("skip-wasm-size"),
        skip_engines: args.has("skip-engines"),
        only_engines: args.has("only-engines"),
        only_editor: args.has("only-editor"),
    }
}

pub fn dispatch(raw: &[String], out: &mut impl Write) -> Result<bool> {
    let Some((command, rest)) = raw.split_first() else {
        return Err(Error::new(USAGE));
    };
    let args = Args::parse(
        rest,
        &[
            "only",
            "root",
            "user",
            "password",
            "ref",
            "megabytes",
            "chunks",
            "runs",
        ],
    )?;
    let root = args.value("root").map_or_else(default_root, PathBuf::from);
    match command.as_str() {
        "verify" => {
            let options = verify::Options {
                only: args.value("only").map(str::to_owned),
                strict: args.has("strict"),
            };
            verify::run(&Repo::new(root), &options, out)
        }
        "ci" => ci::run(&root, ci_scope(&args), out),
        "wasm-size" => crate::wasm_budget::run_budget(&root, out),
        "smoke" => {
            let url = args
                .positional
                .first()
                .ok_or_else(|| Error::new(format!("smoke needs the base url\n{USAGE}")))?;
            smoke::run(
                url,
                args.value("user"),
                args.value("password"),
                args.has("create-admin"),
                out,
            )
        }
        "bench" => {
            let url = args
                .positional
                .first()
                .ok_or_else(|| Error::new(format!("bench needs the base url\n{USAGE}")))?;
            bench::run(
                url,
                args.value("user"),
                args.value("password"),
                args.value("megabytes"),
                args.value("runs"),
                out,
            )
        }
        "search-bench" => search_bench::run(&root, args.value("chunks"), out),
        "nextcloud-drift" => drift::run(&root, args.value("ref"), args.has("release"), out),
        other => Err(Error::new(format!("unknown command `{other}`\n{USAGE}"))),
    }
}

fn default_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .map_or_else(|| PathBuf::from("."), Path::to_path_buf)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn strings(items: &[&str]) -> Vec<String> {
        items.iter().map(|s| (*s).to_owned()).collect()
    }

    #[test]
    fn flags_with_values_and_switches_and_positionals_are_separated() {
        let args = Args::parse(
            &strings(&["http://x", "--only", "size", "--strict"]),
            &["only"],
        )
        .unwrap();
        assert_eq!(args.positional, ["http://x"]);
        assert_eq!(args.value("only"), Some("size"));
        assert!(args.has("strict"));
        assert!(args.value("strict").is_none());
    }

    #[test]
    fn a_value_flag_without_value_is_an_error() {
        assert!(Args::parse(&strings(&["--only"]), &["only"]).is_err());
    }

    #[test]
    fn unknown_commands_print_usage() {
        let error = dispatch(&strings(&["nope"]), &mut Vec::new()).unwrap_err();
        assert!(error.to_string().contains("usage:"));
    }
}
