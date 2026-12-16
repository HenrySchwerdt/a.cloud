use super::contract_types;
use super::laravel::{COMPOSITION_FILE, DOCS, HANDLERS_DIR, ROUTES_DIR};
use super::paths::{JS_DIR, PAGES_DIR, TS_EXTENSIONS, is_test_file};
use super::routes_toml::{self, Contract, Route, normalize};
use super::server_routes::{self, Registered};
use crate::error::Result;

const FRAMEWORK_PAGES: &[&str] = &["Error"];
use crate::lex;
use crate::repo::{Repo, is_generated};
use crate::report::{Findings, Violation};
use std::collections::BTreeSet;

pub fn run(repo: &Repo) -> Result<Findings> {
    let mut findings = Findings::default();
    let Some(contract) = routes_toml::load(repo)? else {
        findings.skip(format!("{} does not exist", routes_toml::PATH));
        return Ok(findings);
    };
    findings.scanned += 1;
    check_registration(repo, &contract, &mut findings)?;
    check_pages(repo, &contract, &mut findings)?;
    check_frontend_usage(repo, &contract, &mut findings)?;
    contract_types::check(repo, &contract, &mut findings)?;
    Ok(findings)
}

fn check_registration(repo: &Repo, contract: &Contract, findings: &mut Findings) -> Result<()> {
    if !repo.dir_exists(ROUTES_DIR) {
        findings.skip(format!(
            "{ROUTES_DIR} does not exist yet, so route registration is unchecked"
        ));
        return Ok(());
    }
    let registered = collect_registered(repo, findings)?;
    let composition = match repo.read(COMPOSITION_FILE)? {
        Some(text) => server_routes::axum(COMPOSITION_FILE, &text).unwrap_or_default(),
        None => Vec::new(),
    };
    for route in &contract.routes {
        let seen = registered
            .iter()
            .chain(&composition)
            .any(|r| server_routes::matches(r, &route.method, &route.path));
        if !seen {
            findings.push(Violation::new(
                routes_toml::PATH,
                route.line,
                format!("{} is in routes.toml but registered nowhere in server", route.key()),
                format!("register it in {ROUTES_DIR} with `route.{}(\"{}\", handlers::<module>::<function>)`. Framework docs: {DOCS}", route.method.to_lowercase(), route.path),
            ));
        }
    }
    check_unlisted(contract, &registered, findings);

    Ok(())
}

fn collect_registered(repo: &Repo, findings: &mut Findings) -> Result<Vec<Registered>> {
    let mut registered: Vec<Registered> = Vec::new();
    for file in repo.files(ROUTES_DIR, &["rs"])? {
        findings.scanned += 1;
        match server_routes::laravel(&file.rel, &file.text) {
            Ok(found) => registered.extend(found),
            Err(message) => findings.push(Violation::new(
                &file.rel,
                1,
                format!("cannot lex: {message}"),
                "fix the syntax error first",
            )),
        }
    }

    Ok(registered)
}

fn check_unlisted(contract: &Contract, registered: &[Registered], findings: &mut Findings) {
    let mut unresolved = 0usize;
    for reg in registered {
        let known = contract
            .routes
            .iter()
            .any(|r| server_routes::matches(reg, &r.method, &r.path));
        if !known && reg.dynamic {
            unresolved += 1;
        }
        if !known && !reg.dynamic {
            findings.push(Violation::new(
                &reg.file,
                reg.line,
                format!("{} {} is registered but missing from {}", reg.method, reg.path, routes_toml::PATH),
                "add it to the right table of crates/api/routes.toml first (pages, visits, http, streams, or nextcloud for the Nextcloud protocol), because the contract changes before the code; or remove the route.",
            ));
        }
    }
    if unresolved > 0 {
        findings.warn(format!("{unresolved} route(s) skipped: their prefix could not be resolved (use a literal, or loop over a literal array or a const array)"));
    }
}

fn rendered_pages(repo: &Repo) -> Result<BTreeSet<String>> {
    let mut pages = BTreeSet::new();
    for dir in [HANDLERS_DIR, ROUTES_DIR] {
        for file in repo.files(dir, &["rs"])? {
            if let Ok(tokens) = lex::tokens(&file.text) {
                pages.extend(tokens.iter().filter_map(lex::Token::string_value));
            }
        }
    }
    Ok(pages)
}

fn check_pages(repo: &Repo, contract: &Contract, findings: &mut Findings) -> Result<()> {
    if !repo.dir_exists(PAGES_DIR) {
        findings.skip(format!(
            "{PAGES_DIR} does not exist yet, so pages are unchecked"
        ));
        return Ok(());
    }
    let rendered = if repo.dir_exists(HANDLERS_DIR) {
        Some(rendered_pages(repo)?)
    } else {
        findings.skip(format!(
            "{HANDLERS_DIR} does not exist yet, so page rendering is unchecked"
        ));
        None
    };
    let mut declared = BTreeSet::new();
    for route in &contract.routes {
        let Some(page) = &route.page else { continue };
        declared.insert(page.clone());
        if !repo.file_exists(&format!("{PAGES_DIR}/{page}.tsx")) {
            findings.push(Violation::new(
                routes_toml::PATH,
                route.line,
                format!("page `{page}` of {} has no file {PAGES_DIR}/{page}.tsx", route.key()),
                format!("create the React page component at {PAGES_DIR}/{page}.tsx taking the props listed in routes.toml."),
            ));
        }
        if rendered.as_ref().is_some_and(|r| !r.contains(page)) {
            findings.push(Violation::new(
                routes_toml::PATH,
                route.line,
                format!("no handler renders page `{page}` of {}", route.key()),
                format!("render it from a handler in {HANDLERS_DIR} with `inertia::render(\"{page}\", props! {{ ... }})`, or with `route.inertia(...)` for a page without props. Framework docs: {DOCS}"),
            ));
        }
    }
    for rel in repo.list(PAGES_DIR, &["tsx"])? {
        let name = rel
            .trim_start_matches(&format!("{PAGES_DIR}/"))
            .trim_end_matches(".tsx")
            .to_owned();
        let framework = FRAMEWORK_PAGES.contains(&name.as_str());
        if !is_test_file(&rel) && !framework && !declared.contains(&name) {
            findings.push(Violation::new(
                &rel,
                1,
                format!("page file `{name}` has no entry in the [pages] table of routes.toml"),
                "add the route and its props to [pages] in crates/api/routes.toml, or delete the file.",
            ));
        }
    }
    Ok(())
}

fn string_literals(text: &str) -> Vec<String> {
    let mut found = Vec::new();
    for line in text.lines() {
        let chars: Vec<char> = line.chars().collect();
        let mut i = 0;
        while i < chars.len() {
            if matches!(chars[i], '\'' | '"' | '`') {
                let quote = chars[i];
                if let Some(len) = chars[i + 1..].iter().position(|c| *c == quote) {
                    found.push(chars[i + 1..i + 1 + len].iter().collect());
                    i += len + 2;
                    continue;
                }
            }
            i += 1;
        }
    }
    found
}

fn normalized_literal(literal: &str) -> String {
    let mut out = String::new();
    let mut rest = literal;
    while let Some(start) = rest.find("${") {
        out.push_str(&rest[..start]);
        out.push_str("{}");
        rest = rest[start..]
            .find('}')
            .map_or("", |end| &rest[start + end + 1..]);
    }
    out.push_str(rest);
    normalize(out.split('?').next().unwrap_or(""))
}

fn check_frontend_usage(repo: &Repo, contract: &Contract, findings: &mut Findings) -> Result<()> {
    let mut used = BTreeSet::new();
    for file in repo.files(JS_DIR, TS_EXTENSIONS)? {
        if is_generated(&file.rel, &file.text) || is_test_file(&file.rel) {
            continue;
        }
        used.extend(
            string_literals(&file.text)
                .iter()
                .map(|l| normalized_literal(l)),
        );
    }
    if used.is_empty() {
        findings.skip(format!(
            "{JS_DIR} has no source files yet, so frontend use of routes is unchecked"
        ));
        return Ok(());
    }
    for route in contract.routes.iter().filter(|r| r.used_by_frontend_code()) {
        if !used.contains(&normalize(&route.path)) {
            findings.push(unused_route(route));
        }
    }
    Ok(())
}

fn unused_route(route: &Route) -> Violation {
    Violation::new(
        routes_toml::PATH,
        route.line,
        format!(
            "{} is in routes.toml but no frontend code uses it",
            route.key()
        ),
        "call it from a page or component with the full path as one literal or template literal (for example `/files/${id}/trash`) through the Inertia router or the HTTP module; or remove the route from routes.toml.",
    )
}

#[cfg(test)]
mod tests {
    use super::super::paths::GENERATED_TYPES;
    use super::*;
    use crate::testkit::fixture;

    const TOML: &str = "[pages]\n\"GET /files\" = { page = \"files/Folder\", props = \"view: FolderView\", access = \"session\" }\n[visits]\n\"POST /files/{id}/trash\" = { access = \"session\" }\n";
    const API: &str = "#[derive(TS)]\n#[serde(rename_all = \"camelCase\")]\npub struct FolderView { pub folder_id: i64 }\n";
    const TYPES: &str = "export type FolderView = { folderId: number, };\n";
    const ROUTES: &str = "use crate::http::handlers::files;\nfn routes(route: &mut Router) {\n    route.get(\"/files\", files::index);\n    route.post(\"/files/{id}/trash\", files::trash);\n}\n";
    const HANDLER: &str = "fn index() { inertia::render(\"files/Folder\", ()); }\n";
    const PAGE: &str = "export default function Folder() { return null; }\n";
    const CLIENT: &str =
        "export const trash = (id: number) => router.post(`/files/${id}/trash`);\n";

    fn complete() -> Vec<(&'static str, &'static str)> {
        vec![
            (routes_toml::PATH, TOML),
            ("crates/api/src/lib.rs", API),
            (GENERATED_TYPES, TYPES),
            ("server/src/routes/web.rs", ROUTES),
            ("server/src/http/handlers/files.rs", HANDLER),
            ("server/resources/js/pages/files/Folder.tsx", PAGE),
            ("server/resources/js/components/Row.tsx", CLIENT),
        ]
    }

    fn run_with(replace: &[(&'static str, &'static str)]) -> Findings {
        let mut files = complete();
        files.retain(|(p, _)| !replace.iter().any(|(r, _)| r == p));
        files.extend_from_slice(replace);
        let dir = fixture(&files);
        run(&Repo::new(dir.path())).unwrap()
    }

    #[test]
    fn consistent_project_passes() {
        let findings = run_with(&[]);
        assert!(!findings.failed(), "{:?}", findings.violations);
        assert!(findings.skipped.is_empty(), "{:?}", findings.skipped);
    }

    #[test]
    fn unregistered_and_unlisted_routes_fail() {
        let routes = "fn routes(route: &mut Router) {\n    route.get(\"/files\", f::a);\n    route.get(\"/extra\", f::b);\n}\n";
        let findings = run_with(&[("server/src/routes/web.rs", routes)]);
        let problems: Vec<&str> = findings
            .violations
            .iter()
            .map(|v| v.problem.as_str())
            .collect();
        assert!(
            problems
                .iter()
                .any(|p| p.contains("POST /files/{id}/trash") && p.contains("nowhere"))
        );
        assert!(
            problems
                .iter()
                .any(|p| p.contains("GET /extra") && p.contains("missing from"))
        );
    }

    #[test]
    fn page_without_file_handler_or_entry_fails() {
        let findings = run_with(&[
            ("server/src/http/handlers/files.rs", "fn index() {}\n"),
            ("server/resources/js/pages/Orphan.tsx", PAGE),
        ]);
        let problems: Vec<&str> = findings
            .violations
            .iter()
            .map(|v| v.problem.as_str())
            .collect();
        assert!(
            problems
                .iter()
                .any(|p| p.contains("no handler renders page"))
        );
        assert!(problems.iter().any(|p| p.contains("`Orphan` has no entry")));
    }

    #[test]
    fn missing_page_file_fails() {
        let dir = fixture(&[
            (routes_toml::PATH, TOML),
            ("server/resources/js/pages/Other.tsx", PAGE),
        ]);
        let missing = run(&Repo::new(dir.path())).unwrap();
        assert!(
            missing
                .violations
                .iter()
                .any(|v| v.problem.contains("has no file"))
        );
    }

    #[test]
    fn unused_route_and_stale_generated_types_fail() {
        let findings = run_with(&[
            (
                "server/resources/js/components/Row.tsx",
                "export const x = '/other';\n",
            ),
            (
                GENERATED_TYPES,
                "export type FolderView = { folderId: number, extra: number, };\nexport type Gone = { a: 1, };\n",
            ),
        ]);
        let problems: Vec<&str> = findings
            .violations
            .iter()
            .map(|v| v.problem.as_str())
            .collect();
        assert!(
            problems
                .iter()
                .any(|p| p.contains("no frontend code uses it"))
        );
        assert!(problems.iter().any(|p| p.contains("has fields")));
        assert!(
            problems
                .iter()
                .any(|p| p.contains("`Gone` no longer exists"))
        );
    }

    #[test]
    fn route_naming_an_unknown_type_fails() {
        let toml = "[pages]\n\"GET /files\" = { page = \"files/Folder\", props = \"view: Nope\", access = \"session\" }\n";
        let findings = run_with(&[(routes_toml::PATH, toml)]);
        assert!(
            findings
                .violations
                .iter()
                .any(|v| v.problem.contains("`Nope`"))
        );
    }

    #[test]
    fn missing_folders_are_skipped_loudly() {
        let dir = fixture(&[(routes_toml::PATH, TOML)]);
        let findings = run(&Repo::new(dir.path())).unwrap();
        assert!(findings.skipped.len() >= 3);
    }
}
