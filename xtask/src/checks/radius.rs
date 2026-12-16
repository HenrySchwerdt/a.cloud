use crate::error::Result;
use crate::repo::Repo;
use crate::report::{Findings, Violation};

const ROOT: &str = "server/resources";
const THEME: &str = "/ui/theme/";
const MAX_PX: u32 = 8;
const MAX_STEP: u32 = 2;

pub fn run(repo: &Repo) -> Result<Findings> {
    let mut findings = Findings::default();
    let files = repo.files(ROOT, &["ts", "tsx", "css"])?;
    if files.is_empty() {
        findings.skip("server/resources has no frontend source files yet");
    }
    for file in files.iter().filter(|file| !file.rel.contains(THEME)) {
        findings.scanned += 1;
        for (index, line) in file.text.lines().enumerate() {
            if let Some(value) = radius_value(line).filter(|value| too_round(value)) {
                findings.push(Violation::new(
                    &file.rel,
                    index + 1,
                    format!("border radius `{}` is not a theme value", value.trim()),
                    "use the radius steps 0, 1 or 2 in sx, `var(--radius-sm)` or `var(--radius-md)` in CSS, or a value from `tokens.radius`; radii above 8px are not part of the design.",
                ));
            }
        }
    }
    Ok(findings)
}

fn radius_value(line: &str) -> Option<&str> {
    let at = line
        .find("borderRadius:")
        .map(|i| i + "borderRadius:".len())
        .or_else(|| {
            line.find("border-radius:")
                .map(|i| i + "border-radius:".len())
        })?;
    let rest = &line[at..];
    let end = rest.find([',', '}', ';']).unwrap_or(rest.len());
    Some(&rest[..end])
}

fn too_round(value: &str) -> bool {
    if value.contains("radius-pill") || value.contains("radius-xl") || value.contains("radius-lg") {
        return true;
    }
    let bytes = value.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if !bytes[i].is_ascii_digit()
            || (i > 0
                && (bytes[i - 1].is_ascii_alphanumeric()
                    || bytes[i - 1] == b'-'
                    || bytes[i - 1] == b'.'))
        {
            i += 1;
            continue;
        }
        let start = i;
        while i < bytes.len() && bytes[i].is_ascii_digit() {
            i += 1;
        }
        let number: u32 = value[start..i].parse().unwrap_or(u32::MAX);
        let tail = &value[i..];
        if tail.starts_with('%') || tail.starts_with('.') {
            continue;
        }
        let limit = if tail.starts_with("px") {
            MAX_PX
        } else {
            MAX_STEP
        };
        if number > limit {
            return true;
        }
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testkit::fixture;

    #[test]
    fn large_literals_in_features_fail_and_theme_steps_pass() {
        let dir = fixture(&[
            (
                "server/resources/js/features/a/A.tsx",
                "const a = { borderRadius: '12px' }\nconst b = { borderRadius: 3 }\nconst c = { borderRadius: 2, x: 1 }\nconst d = { borderRadius: '50%' }\nconst e = { borderRadius: '8px 8px 0 0' }\n",
            ),
            (
                "server/resources/js/features/a/a.module.css",
                ".a { border-radius: var(--radius-pill); }\n.b { border-radius: 16px; }\n.c { border-radius: var(--radius-md); }\n",
            ),
            (
                "server/resources/js/ui/theme/x.ts",
                "const a = { borderRadius: 28 }\n",
            ),
        ]);
        let findings = run(&Repo::new(dir.path())).unwrap();
        let found: Vec<(&str, usize)> = findings
            .violations
            .iter()
            .map(|v| (v.file.as_str(), v.line))
            .collect();
        assert_eq!(
            found,
            [
                ("server/resources/js/features/a/A.tsx", 1),
                ("server/resources/js/features/a/A.tsx", 2),
                ("server/resources/js/features/a/a.module.css", 1),
                ("server/resources/js/features/a/a.module.css", 2)
            ]
        );
    }
}
