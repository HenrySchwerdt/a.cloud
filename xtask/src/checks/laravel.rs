use super::routes_toml::{self, Route};
use super::server_routes::{self, Handler, Registered};
use crate::error::Result;
use crate::lex::{self, Token, matching_close};
use crate::repo::{Repo, line_of};
use crate::report::{Findings, Violation};

pub const ROUTES_DIR: &str = "server/src/routes";
pub const HANDLERS_DIR: &str = "server/src/http/handlers";
pub const COMPOSITION_FILE: &str = "server/src/http/server/mod.rs";
pub const DOCS: &str = "https://laravel.com/rust (docs/routing.md and docs/handlers.md of the installed laravel-rust package)";
const PROTOCOL_ROUTE_PREFIX: &str = "/remote.php";

pub const AXUM_ALLOWLIST: &[(&str, &str, &str)] = &[];

pub fn run(repo: &Repo) -> Result<Findings> {
    let mut findings = Findings::default();
    let Some(contract) = routes_toml::load(repo)? else {
        findings.skip(format!("{} does not exist", routes_toml::PATH));
        return Ok(findings);
    };
    if !repo.dir_exists("server/src") {
        findings.skip("server/src does not exist yet");
        return Ok(findings);
    }
    let routes = collect(repo, ROUTES_DIR, server_routes::laravel, &mut findings)?;
    let composition = collect_file(repo, COMPOSITION_FILE, &mut findings)?;
    if !repo.dir_exists(ROUTES_DIR) {
        findings.skip(format!("{ROUTES_DIR} does not exist yet"));
    }
    for route in &contract.routes {
        check_route(
            route,
            &routes,
            &composition,
            repo.dir_exists(ROUTES_DIR),
            &mut findings,
        );
    }
    check_handlers(repo, &routes, &mut findings)?;
    check_composition(&composition, &mut findings);
    check_axum_outside(repo, &mut findings)?;
    super::laravel_extractors::check(repo, &mut findings)?;
    super::laravel_inputs::check(repo, &mut findings)?;
    Ok(findings)
}

fn collect(
    repo: &Repo,
    dir: &str,
    extract: fn(&str, &str) -> std::result::Result<Vec<Registered>, String>,
    findings: &mut Findings,
) -> Result<Vec<Registered>> {
    let mut all = Vec::new();
    for file in repo.files(dir, &["rs"])? {
        findings.scanned += 1;
        match extract(&file.rel, &file.text) {
            Ok(found) => all.extend(found),
            Err(message) => findings.push(Violation::new(
                &file.rel,
                1,
                format!("cannot lex: {message}"),
                "fix the syntax error first",
            )),
        }
    }
    Ok(all)
}

fn collect_file(repo: &Repo, rel: &str, findings: &mut Findings) -> Result<Vec<Registered>> {
    let Some(text) = repo.read(rel)? else {
        return Ok(Vec::new());
    };
    findings.scanned += 1;
    Ok(server_routes::axum(rel, &text).unwrap_or_default())
}

fn allowlisted(route: &Route) -> bool {
    AXUM_ALLOWLIST.iter().any(|(m, p, _)| {
        *m == route.method && routes_toml::normalize(p) == routes_toml::normalize(&route.path)
    })
}

fn check_route(
    route: &Route,
    laravel: &[Registered],
    composition: &[Registered],
    routes_dir_exists: bool,
    findings: &mut Findings,
) {
    let found = |regs: &[Registered]| {
        regs.iter()
            .any(|r| server_routes::matches(r, &route.method, &route.path))
    };
    if allowlisted(route) {
        if !found(composition) && !found(laravel) && routes_dir_exists {
            findings.push(Violation::new(
                routes_toml::PATH,
                route.line,
                format!("streaming route {} is registered neither through Laravel's router nor in {COMPOSITION_FILE}", route.key()),
                format!("prefer the Laravel router (`route.{}(\"{}\", ...)` with the LimitBody and Timeout middleware for streams); the allowlist only permits axum in {COMPOSITION_FILE}. Framework docs: {DOCS}", route.method.to_lowercase(), route.path),
            ));
        }
        return;
    }
    if routes_dir_exists && !found(laravel) {
        findings.push(Violation::new(
            routes_toml::PATH,
            route.line,
            format!("{} is not registered through Laravel's router in {ROUTES_DIR}/*.rs", route.key()),
            format!("add `route.{}(\"{}\", handlers::<module>::<function>)` to a file in {ROUTES_DIR}; the handler lives in {HANDLERS_DIR}. Framework docs: {DOCS}", route.method.to_lowercase(), route.path),
        ));
    }
}

fn check_handlers(repo: &Repo, routes: &[Registered], findings: &mut Findings) -> Result<()> {
    for file in repo.files(ROUTES_DIR, &["rs"])? {
        let imported = handler_modules(&file.text);
        for reg in routes.iter().filter(|r| r.file == file.rel) {
            let Handler::Path(path) = &reg.handler else {
                if reg.handler == Handler::Closure {
                    findings.push(handler_violation(
                        reg,
                        "is a closure, not a function in the handlers directory",
                    ));
                }
                continue;
            };
            let in_handlers = path.first().is_some_and(|first| imported.contains(first))
                || path.iter().any(|p| p == "handlers");
            if !in_handlers {
                findings.push(handler_violation(
                    reg,
                    "does not come from the handlers directory",
                ));
            }
        }
    }
    Ok(())
}

fn handler_violation(reg: &Registered, why: &str) -> Violation {
    Violation::new(
        &reg.file,
        reg.line,
        format!("the handler of {} {} {why}", reg.method, reg.path),
        format!(
            "write an async function in {HANDLERS_DIR}/<module>.rs, import the module with `use crate::http::handlers::<module>;` and register `{}::<function>`. Framework docs: {DOCS}",
            "<module>"
        ),
    )
}

fn handler_modules(text: &str) -> Vec<String> {
    let Ok(tokens) = lex::tokens(text) else {
        return Vec::new();
    };
    let mut names = Vec::new();
    for (index, token) in tokens.iter().enumerate() {
        if !token.is_ident("use") {
            continue;
        }
        let end = tokens[index..]
            .iter()
            .position(|t| t.is_punct(';'))
            .map_or(tokens.len(), |p| index + p);
        let statement = &tokens[index..end];
        if let Some(at) = statement.iter().position(|t| t.is_ident("handlers")) {
            names.extend(
                statement[at + 1..]
                    .iter()
                    .filter_map(Token::ident)
                    .map(str::to_owned),
            );
        }
    }
    names
}

fn check_composition(composition: &[Registered], findings: &mut Findings) {
    for reg in composition {
        let path_ok = reg.path.starts_with(PROTOCOL_ROUTE_PREFIX)
            || AXUM_ALLOWLIST
                .iter()
                .any(|(_, p, _)| routes_toml::normalize(p) == routes_toml::normalize(&reg.path));
        if !path_ok {
            findings.push(Violation::new(
                &reg.file,
                reg.line,
                format!("axum route {} is neither under {PROTOCOL_ROUTE_PREFIX} nor in the allowlist", reg.path),
                format!("register it with the Laravel router in {ROUTES_DIR}. A bypass needs evidence from the framework docs or source that it cannot do it, plus an entry with the reason in AXUM_ALLOWLIST in xtask/src/checks/laravel.rs. Framework docs: {DOCS}"),
            ));
        }
    }
}

fn check_axum_outside(repo: &Repo, findings: &mut Findings) -> Result<()> {
    for file in repo.files("server/src", &["rs"])? {
        if file.rel == COMPOSITION_FILE {
            continue;
        }
        let Ok(tokens) = lex::tokens(&file.text) else {
            continue;
        };
        for index in axum_router_uses(&tokens) {
            findings.push(Violation::new(
                &file.rel,
                line_of(&file.text, tokens[index].start),
                "axum::Router or axum routing used outside the composition file",
                format!("use the Laravel router (`route.get(...)`, `route.prefix(...).group(...)`) in {ROUTES_DIR}; axum routing belongs only in {COMPOSITION_FILE}. Framework docs: {DOCS}"),
            ));
        }
    }
    Ok(())
}

fn axum_router_uses(tokens: &[Token]) -> Vec<usize> {
    let mut found = Vec::new();
    for (index, token) in tokens.iter().enumerate() {
        let colons = tokens.get(index + 1).is_some_and(|t| t.is_punct(':'))
            && tokens.get(index + 2).is_some_and(|t| t.is_punct(':'));
        if !token.is_ident("axum") || !colons {
            continue;
        }
        let next = &tokens[index + 3..];
        let hit = match next.first() {
            Some(t) if t.is_open('{') => matching_close(tokens, index + 3).is_some_and(|close| {
                tokens[index + 3..close]
                    .iter()
                    .any(|t| t.is_ident("Router") || t.is_ident("routing"))
            }),
            Some(t) => t.is_ident("Router") || t.is_ident("routing"),
            None => false,
        };
        if hit {
            found.push(index);
        }
    }
    found
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testkit::fixture;

    const TOML: &str = "[pages]\n\"GET /files\" = { page = \"files/Folder\", props = \"\", access = \"session\" }\n[visits]\n\"POST /files/folders\" = { input = \"CreateFolderRequest\", access = \"session\" }\n[streams]\n\"PUT /files\" = { input = \"raw body\", output = \"FileEntry\", access = \"session\" }\n";
    const ROUTES: &str = "use crate::http::handlers::files;\npub fn routes(route: &mut Router) {\n    route.get(\"/files\", files::index);\n    route.post(\"/files/folders\", files::create_folder);\n    route.put(\"/files\", files::upload);\n}\n";
    const COMPOSITION: &str =
        "use axum::Router;\nfn mount() { Router::new().route(\"/remote.php/dav\", any(dav)); }\n";

    fn run_with(files: &[(&str, &str)]) -> Findings {
        let mut all = vec![(routes_toml::PATH, TOML)];
        all.extend_from_slice(files);
        let dir = fixture(&all);
        run(&Repo::new(dir.path())).unwrap()
    }

    #[test]
    fn streams_must_go_through_the_laravel_router() {
        let composition = "fn mount() { Router::new().route(\"/files\", put(upload)); }\n";
        let routes = "use crate::http::handlers::files;\npub fn routes(route: &mut Router) {\n    route.get(\"/files\", files::index);\n    route.post(\"/files/folders\", files::create_folder);\n}\n";
        let findings = run_with(&[
            ("server/src/routes/web.rs", routes),
            (COMPOSITION_FILE, composition),
        ]);
        let problems: Vec<&str> = findings
            .violations
            .iter()
            .map(|v| v.problem.as_str())
            .collect();
        assert!(
            problems
                .iter()
                .any(|p| p.contains("PUT /files is not registered through Laravel"))
        );
        assert!(problems.iter().any(|p| p.contains("axum route /files")));
    }

    #[test]
    fn registered_through_laravel_with_handlers_and_streams_passes() {
        let findings = run_with(&[
            ("server/src/routes/web.rs", ROUTES),
            (COMPOSITION_FILE, COMPOSITION),
        ]);
        assert!(!findings.failed(), "{:?}", findings.violations);
    }

    #[test]
    fn missing_route_names_the_endpoint_and_the_docs() {
        let routes = "use crate::http::handlers::files;\npub fn routes(route: &mut Router) { route.get(\"/files\", files::index); route.put(\"/files\", files::upload); }\n";
        let findings = run_with(&[
            ("server/src/routes/web.rs", routes),
            (COMPOSITION_FILE, COMPOSITION),
        ]);
        assert_eq!(findings.violations.len(), 1);
        assert!(
            findings.violations[0]
                .problem
                .contains("POST /files/folders")
        );
        assert!(findings.violations[0].fix.contains("laravel.com/rust"));
    }

    #[test]
    fn axum_outside_the_composition_file_and_closures_fail() {
        let routes = "use axum::routing::get;\npub fn routes(route: &mut Router) {\n    route.get(\"/files\", async || 1);\n    route.post(\"/files/folders\", files::x);\n}\n";
        let findings = run_with(&[
            ("server/src/routes/web.rs", routes),
            (COMPOSITION_FILE, COMPOSITION),
        ]);
        let problems: Vec<&str> = findings
            .violations
            .iter()
            .map(|v| v.problem.as_str())
            .collect();
        assert!(
            problems
                .iter()
                .any(|p| p.contains("outside the composition file"))
        );
        assert!(problems.iter().any(|p| p.contains("closure")));
        assert!(
            problems
                .iter()
                .any(|p| p.contains("not come from the handlers"))
        );
    }

    #[test]
    fn axum_route_outside_remote_php_fails() {
        let composition = "fn mount() { Router::new().route(\"/files/folders\", post(x)); }\n";
        let findings = run_with(&[
            ("server/src/routes/web.rs", ROUTES),
            (COMPOSITION_FILE, composition),
        ]);
        assert!(
            findings
                .violations
                .iter()
                .any(|v| v.problem.contains("allowlist"))
        );
    }

    #[test]
    fn missing_server_is_skipped() {
        let findings = run_with(&[]);
        assert!(!findings.skipped.is_empty());
        assert!(!findings.failed());
    }
}
