use super::paths::{EFFECT_DIR, JS_DIR, TIMER_MODULE, TS_EXTENSIONS, is_test_file};
use super::ts::{self, TsFacts};
use crate::error::Result;
use crate::repo::{Repo, is_generated, line_of};
use crate::report::{Findings, Violation};

const EFFECTS: &[&str] = &["useEffect", "useLayoutEffect", "useInsertionEffect"];
const TIMERS: &[&str] = &[
    "setTimeout",
    "setInterval",
    "requestAnimationFrame",
    "requestIdleCallback",
    "queueMicrotask",
];
pub const REQUIRED_ESLINT_RULES: &[&str] = &[
    "react-hooks/rules-of-hooks",
    "react-hooks/exhaustive-deps",
    "react-hooks/set-state-in-effect",
    "@typescript-eslint/no-explicit-any",
];
const ESLINT_CONFIGS: &[&str] = &[
    "server/eslint.config.js",
    "server/eslint.config.mjs",
    "server/eslint.config.cjs",
    "server/eslint.config.ts",
    "server/eslint.config.mts",
];
const EFFECT_FIX: &str = "take the value from the page props, compute it during render, do the work in the event handler that causes it, or reset state with a `key` on the component. A genuine subscription belongs in a hook under server/resources/js/ui/hooks/.";
const TIMER_FIX: &str = "use a CSS transition or animation for visual timing; for debounce or delay use the helpers in server/resources/js/ui/timers.ts, the only module allowed to touch timers.";

pub fn run(repo: &Repo) -> Result<Findings> {
    let mut findings = Findings::default();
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
    check_eslint_config(repo, &mut findings)?;
    Ok(findings)
}

fn inspect(rel: &str, text: &str, facts: &TsFacts, findings: &mut Findings) {
    for mention in &facts.mentions {
        let line = line_of(text, mention.offset);
        if EFFECTS.contains(&mention.name.as_str()) && !rel.starts_with(EFFECT_DIR) {
            findings.push(Violation::new(
                rel,
                line,
                format!("`{}` outside {EFFECT_DIR}", mention.name),
                EFFECT_FIX,
            ));
        }
        let timer_exempt = rel == TIMER_MODULE || is_test_file(rel);
        if TIMERS.contains(&mention.name.as_str()) && !timer_exempt {
            findings.push(Violation::new(
                rel,
                line,
                format!("`{}` outside the timer module", mention.name),
                TIMER_FIX,
            ));
        }
    }
    for comment in facts
        .comments
        .iter()
        .filter(|c| c.text.contains("eslint-disable"))
    {
        findings.push(Violation::new(
            rel,
            line_of(text, comment.offset),
            "`eslint-disable` switches a lint rule off",
            "delete the directive and fix the code the rule objects to; the rules are fixed by xtask, not per file.",
        ));
    }
}

fn check_eslint_config(repo: &Repo, findings: &mut Findings) -> Result<()> {
    let mut found = None;
    for rel in ESLINT_CONFIGS {
        if let Some(text) = repo.read(rel)? {
            found = Some((*rel, text));
            break;
        }
    }
    let Some((rel, text)) = found else {
        findings.push(Violation::new(
            ESLINT_CONFIGS[0],
            1,
            "ESLint config is missing",
            format!(
                "create server/eslint.config.js and set these rules to \"error\": {}.",
                REQUIRED_ESLINT_RULES.join(", ")
            ),
        ));
        return Ok(());
    };
    findings.scanned += 1;
    let facts = match ts::analyze(rel, &text) {
        Ok(facts) => facts,
        Err(message) => {
            findings.push(Violation::new(
                rel,
                1,
                format!("cannot parse: {message}"),
                "fix the syntax error first",
            ));
            return Ok(());
        }
    };
    for rule in REQUIRED_ESLINT_RULES {
        let settings: Vec<bool> = facts
            .rule_settings
            .iter()
            .filter(|s| s.name == *rule)
            .map(|s| s.is_error)
            .collect();
        if settings.is_empty() || settings.contains(&false) {
            findings.push(Violation::new(
                rel,
                1,
                format!("ESLint rule `{rule}` is not set to \"error\" explicitly in the config"),
                format!("set `'{rule}': 'error'` in {rel}; warnings and omitted rules let violations slip through. `cargo xtask ci` also runs ESLint with --max-warnings 0."),
            ));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testkit::fixture;

    fn config(level: &str) -> String {
        let rules: Vec<String> = REQUIRED_ESLINT_RULES
            .iter()
            .map(|r| format!("'{r}': '{level}'"))
            .collect();
        format!(
            "export default [{{ rules: {{ {} }} }}];\n",
            rules.join(", ")
        )
    }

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
    fn allowed_places_pass() {
        let cfg = config("error");
        let found = problems(&[
            ("server/eslint.config.js", &cfg),
            (
                "server/resources/js/ui/hooks/useWindowSize.ts",
                "export const h = () => { useEffect(() => {}, []); };\n",
            ),
            (
                TIMER_MODULE,
                "export const later = (f: () => void) => setTimeout(f, 1);\n",
            ),
            (
                "server/resources/js/ui/a.test.tsx",
                "setTimeout(() => {}, 1);\n",
            ),
        ]);
        assert!(found.is_empty(), "{found:?}");
    }

    #[test]
    fn effects_timers_and_disable_directives_fail_with_alternatives() {
        let cfg = config("error");
        let dir = fixture(&[
            ("server/eslint.config.js", &cfg),
            (
                "server/resources/js/pages/A.tsx",
                "const a = () => { React.useEffect(() => {}); requestAnimationFrame(f); queueMicrotask(g); };\n",
            ),
            (
                "server/resources/js/pages/B.test.tsx",
                "// eslint-disable-next-line\nuseLayoutEffect(f);\nsetInterval(f, 1);\n",
            ),
        ]);
        let findings = run(&Repo::new(dir.path())).unwrap();
        assert_eq!(findings.violations.len(), 5);
        assert!(findings.violations.iter().any(|v| v.fix.contains("`key`")));
        assert!(
            findings
                .violations
                .iter()
                .any(|v| v.fix.contains("CSS transition"))
        );
    }

    #[test]
    fn renaming_destructuring_and_passing_do_not_hide_a_banned_function() {
        let cfg = config("error");
        let found = problems(&[
            ("server/eslint.config.js", &cfg),
            (
                "server/resources/js/pages/A.ts",
                "import { useEffect as run } from 'react';\nrun(() => {});\n",
            ),
            (
                "server/resources/js/pages/B.ts",
                "const { setTimeout: later } = window;\nlater(f, 1);\n",
            ),
            (
                "server/resources/js/pages/C.ts",
                "const later = globalThis.setInterval;\n",
            ),
        ]);
        assert_eq!(found.len(), 3, "{found:?}");
    }

    #[test]
    fn eslint_rules_must_be_errors_and_present() {
        let warn = config("warn");
        assert_eq!(
            problems(&[
                ("server/eslint.config.js", &warn),
                ("server/resources/js/a.ts", "export const a = 1;\n")
            ])
            .len(),
            REQUIRED_ESLINT_RULES.len()
        );
        assert_eq!(
            problems(&[("server/resources/js/a.ts", "export const a = 1;\n")]).len(),
            1
        );
    }

    #[test]
    fn missing_frontend_is_skipped() {
        let dir = fixture(&[]);
        assert_eq!(run(&Repo::new(dir.path())).unwrap().skipped.len(), 1);
    }
}
