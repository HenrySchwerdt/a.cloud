use crate::checks;
use crate::error::{Error, Result};
use crate::repo::Repo;
use crate::report::{self, Findings};
use std::io::Write;

pub struct Options {
    pub only: Option<String>,
    pub strict: bool,
}

pub fn run(repo: &Repo, options: &Options, out: &mut impl Write) -> Result<bool> {
    let selected: Vec<&checks::Check> = match &options.only {
        Some(name) => vec![checks::find(name).ok_or_else(|| {
            Error::new(format!(
                "unknown check `{name}`; available: {}",
                checks::names().join(", ")
            ))
        })?],
        None => checks::ALL.iter().collect(),
    };
    let (mut passed, mut failed, mut skipped) = (0usize, 0usize, 0usize);
    for check in selected {
        let findings = (check.run)(repo).unwrap_or_else(|error| error_findings(check.name, &error));
        report::render(check.name, &findings, out)?;
        let is_skipped = !findings.skipped.is_empty();
        skipped += usize::from(is_skipped);
        if findings.failed() || (options.strict && is_skipped) {
            failed += 1;
        } else {
            passed += 1;
        }
    }
    writeln!(
        out,
        "verify: {passed} passed, {failed} failed, {skipped} with skipped parts"
    )?;
    if skipped > 0 {
        writeln!(
            out,
            "SKIPPED parts check folders that do not exist yet; use --strict to fail on them."
        )?;
    }
    Ok(failed == 0)
}

fn error_findings(name: &str, error: &Error) -> Findings {
    let mut findings = Findings::default();
    findings.push(crate::report::Violation::new(
        name,
        1,
        format!("the check could not run: {error}"),
        "fix the file named in the message, then run the check again.",
    ));
    findings
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testkit::fixture;

    fn verify(files: &[(&str, &str)], only: Option<&str>, strict: bool) -> (bool, String) {
        let dir = fixture(files);
        let mut out = Vec::new();
        let options = Options {
            only: only.map(str::to_owned),
            strict,
        };
        let ok = run(&Repo::new(dir.path()), &options, &mut out).unwrap();
        (ok, String::from_utf8(out).unwrap())
    }

    #[test]
    fn only_runs_one_check_and_reports_violations_with_fixes() {
        let (ok, text) = verify(
            &[("crates/core/src/lib.rs", "// no\nfn a() {}\n")],
            Some("comments"),
            false,
        );
        assert!(!ok);
        assert!(text.contains("crates/core/src/lib.rs:1: [comments] comment"));
        assert!(text.contains("verify: 0 passed, 1 failed"));
        assert!(!text.contains("boundaries"));
    }

    #[test]
    fn unknown_check_names_list_the_available_ones() {
        let dir = fixture(&[]);
        let options = Options {
            only: Some("nope".to_owned()),
            strict: false,
        };
        let error = run(&Repo::new(dir.path()), &options, &mut Vec::new()).unwrap_err();
        assert!(error.to_string().contains("available: boundaries"));
    }

    #[test]
    fn skipped_parts_pass_normally_and_fail_when_strict() {
        let files = [("crates/core/src/lib.rs", "fn a() {}\n")];
        assert!(verify(&files, Some("size"), false).0);
        assert!(!verify(&files, Some("size"), true).0);
    }
}
