use std::io::Write;
use std::process::ExitCode;

use acloud_extract::{Kind, extract_stream};
use acloud_sandbox::{Limits, enter};

const SANDBOX: Limits = Limits {
    cpu_seconds: 20,
    address_space_bytes: 2 * 1024 * 1024 * 1024,
};

fn main() -> ExitCode {
    match enter(SANDBOX) {
        Ok(Some(notice)) => {
            let _ = writeln!(std::io::stderr(), "{notice}");
        }
        Ok(None) => {}
        Err(refusal) => return fail(&refusal),
    }
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let [kind] = arguments.as_slice() else {
        return fail("usage: acloud-extract <pdf|docx|xlsx|pptx> < input");
    };
    let Some(kind) = Kind::from_argument(kind) else {
        return fail("unknown kind");
    };
    match extract_stream(kind, std::io::stdin().lock()) {
        Ok(text) => match std::io::stdout().write_all(text.as_bytes()) {
            Ok(()) => ExitCode::SUCCESS,
            Err(error) => fail(&error.to_string()),
        },
        Err(error) => fail(&error.to_string()),
    }
}

fn fail(message: &str) -> ExitCode {
    let _ = writeln!(std::io::stderr(), "{message}");
    ExitCode::from(2)
}
