use super::{css, ts};
use crate::error::Result;
use crate::lex::{self, Kind, Token};
use crate::repo::{Repo, SourceFile, is_generated, line_of};
use crate::report::{Findings, Violation};

const PROBLEM: &str = "comment";
const FIX: &str = "delete it; if the code needs explaining, rename the item or extract a function so the code says it. Project knowledge belongs in AGENTS.md or docs/.";
const EXTENSIONS: &[&str] = &["rs", "ts", "tsx", "mts", "cts", "css"];

pub fn run(repo: &Repo) -> Result<Findings> {
    let mut findings = Findings::default();
    let mut seen = Seen::default();
    for file in repo.files("", EXTENSIONS)? {
        if is_generated(&file.rel, &file.text) {
            continue;
        }
        findings.scanned += 1;
        seen.note(&file.rel);
        inspect(&file, &mut findings);
    }
    seen.report_missing(&mut findings);
    Ok(findings)
}

#[derive(Default)]
struct Seen {
    rust: bool,
    typescript: bool,
    css: bool,
}

impl Seen {
    fn note(&mut self, rel: &str) {
        match rel.rsplit('.').next().unwrap_or("") {
            "rs" => self.rust = true,
            "css" => self.css = true,
            _ => self.typescript = true,
        }
    }

    fn report_missing(&self, findings: &mut Findings) {
        for (present, what) in [
            (self.rust, "Rust"),
            (self.typescript, "TypeScript"),
            (self.css, "CSS"),
        ] {
            if !present {
                findings.skip(format!("no {what} files exist yet"));
            }
        }
    }
}

fn inspect(file: &SourceFile, findings: &mut Findings) {
    let offsets = match file.rel.rsplit('.').next().unwrap_or("") {
        "rs" => rust_comment_offsets(&file.text),
        "css" => Ok(css::comment_offsets(&file.text)),
        _ => ts::analyze(&file.rel, &file.text)
            .map(|facts| facts.comments.iter().map(|c| c.offset).collect()),
    };
    match offsets {
        Ok(offsets) => {
            for offset in offsets {
                let line = line_of(&file.text, offset);
                findings.push(Violation::new(&file.rel, line, PROBLEM, FIX));
            }
        }
        Err(message) => findings.push(Violation::new(
            &file.rel,
            1,
            format!("cannot parse, so comments cannot be ruled out: {message}"),
            "fix the syntax error first",
        )),
    }
}

pub fn rust_comment_offsets(text: &str) -> std::result::Result<Vec<usize>, String> {
    let tokens = lex::tokens(text)?;
    let mut found = Vec::new();
    let mut cursor = 0;
    for token in &tokens {
        if token.start < cursor {
            cursor = cursor.max(token.end);
            continue;
        }
        gap_comments(text, cursor, token.start, &mut found);
        if is_doc_comment(text, token) {
            found.push(token.start);
        }
        cursor = token.end;
    }
    gap_comments(text, cursor, text.len(), &mut found);
    Ok(found)
}

fn is_doc_comment(text: &str, token: &Token) -> bool {
    matches!(token.kind, Kind::Punct('#'))
        && (text[token.start..].starts_with("//") || text[token.start..].starts_with("/*"))
}

fn gap_comments(text: &str, from: usize, to: usize, found: &mut Vec<usize>) {
    let gap = &text[from..to];
    let mut i = 0;
    while i < gap.len() {
        let rest = &gap[i..];
        if rest.starts_with("//") {
            found.push(from + i);
            i += rest.find('\n').unwrap_or(rest.len());
        } else if rest.starts_with("/*") {
            found.push(from + i);
            i += block_comment_len(rest);
        } else {
            i += rest.chars().next().map_or(1, char::len_utf8);
        }
    }
}

fn block_comment_len(rest: &str) -> usize {
    let mut depth = 0usize;
    let mut i = 0;
    while i < rest.len() {
        if rest[i..].starts_with("/*") {
            depth += 1;
            i += 2;
        } else if rest[i..].starts_with("*/") {
            depth -= 1;
            i += 2;
            if depth == 0 {
                return i;
            }
        } else {
            i += rest[i..].chars().next().map_or(1, char::len_utf8);
        }
    }
    rest.len()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testkit::fixture;

    fn lines(text: &str) -> Vec<usize> {
        rust_comment_offsets(text)
            .unwrap()
            .into_iter()
            .map(|o| line_of(text, o))
            .collect()
    }

    #[test]
    fn rust_line_block_nested_and_doc_comments_are_found() {
        let source = "fn a() {} // one\n/* two /* nested */ */\n/// three\nfn b() {}\n//! four\n";
        assert_eq!(lines(source), [1, 2, 3, 5]);
    }

    #[test]
    fn rust_strings_urls_and_raw_strings_are_not_comments() {
        let source = "fn a() { let u = \"http://x\"; let r = r#\"// y /* z\"#; let c = '/'; }\n";
        assert!(lines(source).is_empty());
    }

    #[test]
    fn failing_fixture_names_file_and_line() {
        let dir = fixture(&[
            ("crates/core/src/lib.rs", "fn a() {}\n// hi\n"),
            ("server/resources/js/a.ts", "const a = 1; // hi\n"),
            ("server/resources/css/a.css", "a{}\n/* hi */\n"),
        ]);
        let findings = run(&Repo::new(dir.path())).unwrap();
        let places: Vec<(String, usize)> = findings
            .violations
            .iter()
            .map(|v| (v.file.clone(), v.line))
            .collect();
        assert_eq!(
            places,
            [
                ("crates/core/src/lib.rs".to_owned(), 2),
                ("server/resources/css/a.css".to_owned(), 2),
                ("server/resources/js/a.ts".to_owned(), 1),
            ]
        );
        assert!(findings.violations[0].fix.contains("rename"));
    }

    #[test]
    fn passing_fixture_is_clean_and_generated_files_are_exempt() {
        let dir = fixture(&[
            ("crates/core/src/lib.rs", "fn a() { let u = \"//x\"; }\n"),
            ("server/resources/js/a.ts", "export const u = 'http://x';\n"),
            (
                "server/resources/css/a.css",
                "a{background:url(//x/y.png)}\n",
            ),
            (
                "server/resources/js/types/generated/api.ts",
                "// generated\nexport type A = 1;\n",
            ),
        ]);
        let findings = run(&Repo::new(dir.path())).unwrap();
        assert!(!findings.failed());
        assert!(findings.skipped.is_empty());
    }

    #[test]
    fn missing_languages_are_reported_as_skipped() {
        let dir = fixture(&[("crates/core/src/lib.rs", "fn a() {}\n")]);
        let findings = run(&Repo::new(dir.path())).unwrap();
        assert_eq!(findings.skipped.len(), 2);
    }

    #[test]
    fn unparsable_typescript_fails_instead_of_passing_silently() {
        let dir = fixture(&[("server/resources/js/a.ts", "const = ;\n")]);
        let findings = run(&Repo::new(dir.path())).unwrap();
        assert!(findings.failed());
    }
}
