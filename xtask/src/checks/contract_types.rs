use super::apitypes::{self, RustType};
use super::paths::GENERATED_TYPES;
use super::routes_toml::{self, Contract};
use crate::error::Result;
use crate::repo::Repo;
use crate::report::{Findings, Violation};
use std::collections::BTreeSet;

pub fn check(repo: &Repo, contract: &Contract, findings: &mut Findings) -> Result<()> {
    if !repo.dir_exists("crates/api/src") {
        findings.skip("crates/api/src does not exist yet");
        return Ok(());
    }
    let rust = apitypes::rust_types(repo)?;
    check_referenced_types(contract, &rust, findings);
    let Some(text) = repo.read(GENERATED_TYPES)? else {
        findings.push(Violation::new(
            GENERATED_TYPES,
            1,
            "generated TypeScript types are missing",
            "regenerate them with `cargo test -p acloud --test generated_types`, which writes server/resources/js/types/api.ts, and commit the result.",
        ));
        return Ok(());
    };
    compare_types(&rust, &apitypes::ts_types(&text), findings);
    Ok(())
}

fn check_referenced_types(contract: &Contract, rust: &[RustType], findings: &mut Findings) {
    let known: BTreeSet<&str> = rust.iter().map(|t| t.name.as_str()).collect();
    for name in contract
        .shared_types
        .iter()
        .filter(|n| !known.contains(n.as_str()))
    {
        findings.push(Violation::new(
            routes_toml::PATH,
            1,
            format!("[shared_props] names type `{name}`, which crates/api does not define"),
            "define the type in crates/api with #[derive(TS)] first, then regenerate the TypeScript types.",
        ));
    }
    for route in &contract.routes {
        for name in route.types.iter().filter(|n| !known.contains(n.as_str())) {
            findings.push(Violation::new(
                routes_toml::PATH,
                route.line,
                format!("{} names type `{name}`, which crates/api does not define", route.key()),
                "define the type in crates/api with #[derive(TS)] first, then regenerate the TypeScript types.",
            ));
        }
    }
}

fn compare_types(rust: &[RustType], ts: &[apitypes::TsType], findings: &mut Findings) {
    let regenerate = "regenerate it with `cargo test -p acloud --test generated_types` and commit it; never edit it by hand.";
    for expected in rust {
        let Some(actual) = ts.iter().find(|t| t.name == expected.name) else {
            findings.push(Violation::new(
                &expected.file,
                expected.line,
                format!("type `{}` is missing from {GENERATED_TYPES}", expected.name),
                regenerate,
            ));
            continue;
        };
        if let (Some(want), Some(have)) = (&expected.fields, &actual.fields)
            && want != have
        {
            findings.push(Violation::new(
                GENERATED_TYPES,
                actual.line,
                format!(
                    "type `{}` has fields {have:?} but crates/api defines {want:?}",
                    expected.name
                ),
                regenerate,
            ));
        }
    }
    for actual in ts.iter().filter(|t| rust.iter().all(|r| r.name != t.name)) {
        findings.push(Violation::new(
            GENERATED_TYPES,
            actual.line,
            format!("type `{}` no longer exists in crates/api", actual.name),
            regenerate,
        ));
    }
}
