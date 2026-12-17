use std::io::{Read, Write};
use std::process::ExitCode;

use crate::{Limits, UNCONFINED_NOTICE};

pub struct Failure {
    pub code: &'static str,
    pub message: String,
}

pub fn read_limited(limit: u64) -> std::io::Result<Option<Vec<u8>>> {
    let mut bytes = Vec::new();
    std::io::stdin()
        .lock()
        .take(limit + 1)
        .read_to_end(&mut bytes)?;
    Ok((bytes.len() as u64 <= limit).then_some(bytes))
}

pub fn parse_failure(errors: &str) -> Option<(&str, &str)> {
    let line = errors
        .lines()
        .find(|line| !line.starts_with(UNCONFINED_NOTICE))?;
    line.split_once(": ")
        .filter(|(code, _)| code.chars().all(|c| c.is_ascii_lowercase()))
}

pub fn first_line(errors: &str) -> &str {
    errors
        .lines()
        .find(|line| !line.starts_with(UNCONFINED_NOTICE))
        .unwrap_or_default()
}

pub fn serve(
    limits: Limits,
    scratch: &[&std::path::Path],
    work: impl FnOnce() -> Result<Vec<u8>, Failure>,
) -> ExitCode {
    match crate::enter_with_scratch(limits, scratch) {
        Ok(Some(notice)) => {
            let _ = writeln!(std::io::stderr(), "{notice}");
        }
        Ok(None) => {}
        Err(refusal) => {
            let _ = writeln!(std::io::stderr(), "{refusal}");
            return ExitCode::from(2);
        }
    }
    match work() {
        Ok(bytes) => match std::io::stdout().write_all(&bytes) {
            Ok(()) => ExitCode::SUCCESS,
            Err(error) => report(&Failure {
                code: "io",
                message: error.to_string(),
            }),
        },
        Err(failure) => report(&failure),
    }
}

fn report(failure: &Failure) -> ExitCode {
    let _ = writeln!(std::io::stderr(), "{}: {}", failure.code, failure.message);
    ExitCode::from(2)
}
