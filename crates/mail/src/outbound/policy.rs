#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mode {
    Enforce,
    Testing,
    None,
}

impl Mode {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Enforce => "enforce",
            Self::Testing => "testing",
            Self::None => "none",
        }
    }

    pub fn parse(text: &str) -> Option<Self> {
        match text {
            "enforce" => Some(Self::Enforce),
            "testing" => Some(Self::Testing),
            "none" => Some(Self::None),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Policy {
    pub mode: Mode,
    pub mx: Vec<String>,
    pub max_age: i64,
}

pub const MAX_AGE_CAP: i64 = 31_557_600;
const MAX_MX: usize = 100;

pub fn parse(text: &str) -> Option<Policy> {
    let mut version = false;
    let mut mode = None;
    let mut max_age = None;
    let mut mx = Vec::new();
    for line in text.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let (key, value) = line.split_once(':')?;
        let value = value.trim();
        match key.trim().to_ascii_lowercase().as_str() {
            "version" => version = value == "STSv1",
            "mode" => mode = Mode::parse(value),
            "max_age" => max_age = value.parse::<i64>().ok().filter(|age| *age >= 0),
            "mx" => {
                if mx.len() >= MAX_MX || value.is_empty() {
                    return None;
                }
                mx.push(value.to_ascii_lowercase());
            }
            _ => {}
        }
    }
    let mode = mode?;
    if !version || (mode != Mode::None && mx.is_empty()) {
        return None;
    }
    Some(Policy {
        mode,
        mx,
        max_age: max_age?.min(MAX_AGE_CAP),
    })
}

pub fn mx_allowed(patterns: &[String], host: &str) -> bool {
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    patterns
        .iter()
        .any(|pattern| match pattern.strip_prefix("*.") {
            Some(suffix) => host
                .strip_suffix(suffix)
                .and_then(|head| head.strip_suffix('.'))
                .is_some_and(|label| !label.is_empty() && !label.contains('.')),
            None => *pattern == host,
        })
}
