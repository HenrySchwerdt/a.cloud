use super::paths::{HTTP_DIR, JS_DIR, TS_EXTENSIONS};
use super::ts::{self, TsFacts};
use crate::error::{Error, Result};
use crate::repo::{Repo, is_generated, line_of};
use crate::report::{Findings, Violation};

const ROUTERS: &[&str] = &[
    "react-router",
    "react-router-dom",
    "@tanstack/react-router",
    "wouter",
    "@remix-run/router",
    "next/router",
    "next/navigation",
    "@reach/router",
    "navigo",
];
const CACHES: &[&str] = &[
    "@tanstack/react-query",
    "react-query",
    "swr",
    "@apollo/client",
    "urql",
    "@urql/core",
    "react-fetching-library",
];
const HTTP_CLIENTS: &[&str] = &["axios", "ky", "got", "superagent", "ofetch", "redaxios"];
const ROUTER_FIX: &str = "navigate with Inertia: <Link href=\"/files\"> and router.visit/router.post from @inertiajs/react; the server decides the page.";
const CACHE_FIX: &str = "read data from the page props the handler passes; after a change do an Inertia visit and let the server send fresh props. No client-side server-state cache.";
const HTTP_FIX: &str = "prefer an Inertia visit or form; if a JSON or streaming call is unavoidable, put it in the one http module, server/resources/js/http/, and call that.";

pub fn run(repo: &Repo) -> Result<Findings> {
    let mut findings = Findings::default();
    if repo.dir_exists("web") {
        findings.push(Violation::new(
            "web",
            1,
            "web/ exists, but the frontend is part of the Laravel app now",
            "move what is still needed into server/resources/js and server/resources/css as Inertia pages and delete web/ yourself; this check only reports.",
        ));
    }
    check_package(repo, &mut findings)?;
    if !repo.dir_exists(JS_DIR) {
        findings.skip(format!("{JS_DIR} does not exist yet"));
        return Ok(findings);
    }
    for file in repo.files(JS_DIR, TS_EXTENSIONS)? {
        if is_generated(&file.rel, &file.text) {
            continue;
        }
        findings.scanned += 1;
        match ts::analyze(&file.rel, &file.text) {
            Ok(facts) => inspect(&file.rel, &file.text, &facts, &mut findings),
            Err(message) => findings.push(Violation::new(
                &file.rel,
                1,
                format!("cannot parse: {message}"),
                "fix the syntax error first",
            )),
        }
    }
    Ok(findings)
}

fn matches_module(import: &str, banned: &[&str]) -> bool {
    banned
        .iter()
        .any(|b| import == *b || import.starts_with(&format!("{b}/")))
}

fn inspect(rel: &str, text: &str, facts: &TsFacts, findings: &mut Findings) {
    let is_http_module = rel.starts_with(HTTP_DIR);
    for import in &facts.imports {
        let line = line_of(text, import.offset);
        if matches_module(&import.name, ROUTERS) {
            findings.push(Violation::new(
                rel,
                line,
                format!("client router `{}` imported", import.name),
                ROUTER_FIX,
            ));
        }
        if matches_module(&import.name, CACHES) {
            findings.push(Violation::new(
                rel,
                line,
                format!("server-state cache `{}` imported", import.name),
                CACHE_FIX,
            ));
        }
        if matches_module(&import.name, HTTP_CLIENTS) && !is_http_module {
            findings.push(Violation::new(
                rel,
                line,
                format!(
                    "HTTP client `{}` imported outside the http module",
                    import.name
                ),
                HTTP_FIX,
            ));
        }
    }
    if is_http_module {
        return;
    }
    for call in facts.calls.iter().filter(|c| c.name == "fetch") {
        findings.push(Violation::new(
            rel,
            line_of(text, call.offset),
            "`fetch` called outside the http module",
            HTTP_FIX,
        ));
    }
    for built in facts
        .constructions
        .iter()
        .filter(|c| c.name == "XMLHttpRequest")
    {
        findings.push(Violation::new(
            rel,
            line_of(text, built.offset),
            "`XMLHttpRequest` used outside the http module",
            HTTP_FIX,
        ));
    }
}

fn check_package(repo: &Repo, findings: &mut Findings) -> Result<()> {
    let Some(text) = repo.read("server/package.json")? else {
        return Ok(());
    };
    let json: serde_json::Value =
        serde_json::from_str(&text).map_err(|e| Error::new(format!("server/package.json: {e}")))?;
    findings.scanned += 1;
    for section in ["dependencies", "devDependencies"] {
        let Some(map) = json.get(section).and_then(serde_json::Value::as_object) else {
            continue;
        };
        for name in map.keys() {
            let line = text
                .lines()
                .position(|l| l.contains(&format!("\"{name}\"")))
                .map_or(1, |i| i + 1);
            if matches_module(name, ROUTERS) {
                findings.push(Violation::new(
                    "server/package.json",
                    line,
                    format!("client router `{name}` is a dependency"),
                    ROUTER_FIX,
                ));
            }
            if matches_module(name, CACHES) {
                findings.push(Violation::new(
                    "server/package.json",
                    line,
                    format!("server-state cache `{name}` is a dependency"),
                    CACHE_FIX,
                ));
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testkit::fixture;

    fn problems(files: &[(&str, &str)]) -> Vec<String> {
        let dir = fixture(files);
        run(&Repo::new(dir.path()))
            .unwrap()
            .violations
            .into_iter()
            .map(|v| v.problem)
            .collect()
    }

    #[test]
    fn inertia_only_code_passes() {
        let found = problems(&[
            (
                "server/resources/js/pages/Home.tsx",
                "import { Link, router } from '@inertiajs/react';\nexport const go = () => router.post('/x');\n",
            ),
            (
                "server/resources/js/http/client.ts",
                "export const get = (u: string) => fetch(u);\n",
            ),
            (
                "server/package.json",
                "{\"dependencies\":{\"react\":\"1\",\"@inertiajs/react\":\"2\"}}",
            ),
        ]);
        assert!(found.is_empty(), "{found:?}");
    }

    #[test]
    fn routers_caches_and_stray_fetch_fail() {
        let found = problems(&[
            (
                "server/resources/js/a.tsx",
                "import { Route } from 'react-router-dom';\nimport useSWR from 'swr';\nimport axios from 'axios';\nexport const f = () => fetch('/x');\nexport const g = () => window.fetch('/y');\nconst x = new XMLHttpRequest();\n",
            ),
            (
                "server/package.json",
                "{\"dependencies\":{\"@tanstack/react-query\":\"5\"}}",
            ),
        ]);
        assert_eq!(found.len(), 7, "{found:?}");
    }

    #[test]
    fn web_directory_is_reported_but_not_touched() {
        let dir = fixture(&[("web/package.json", "{}")]);
        let findings = run(&Repo::new(dir.path())).unwrap();
        assert_eq!(findings.violations[0].file, "web");
        assert!(dir.path().join("web/package.json").exists());
    }

    #[test]
    fn missing_frontend_is_skipped() {
        let dir = fixture(&[]);
        let findings = run(&Repo::new(dir.path())).unwrap();
        assert_eq!(findings.skipped.len(), 1);
    }
}
