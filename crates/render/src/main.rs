use std::io::Write;
use std::process::ExitCode;

use acloud_render::{Confinement, Kind, UNCONFINED_NOTICE, forbid_file_access, render_stream};

#[cfg(target_os = "linux")]
const ADDRESS_SPACE_BYTES: u64 = 1024 * 1024 * 1024;
const CPU_SECONDS: u64 = 12;
const MAX_SIZE: u32 = 2048;

fn main() -> ExitCode {
    limit_resources();
    if let Confinement::Unavailable(reason) = forbid_file_access() {
        let _ = writeln!(std::io::stderr(), "{UNCONFINED_NOTICE}{reason}");
    }
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let [kind, size] = arguments.as_slice() else {
        return fail("usage: acloud-render <pdf|text> <size> < input");
    };
    let (Some(kind), Ok(size)) = (Kind::from_argument(kind), size.parse::<u32>()) else {
        return fail("unknown kind or size");
    };
    if size == 0 || size > MAX_SIZE {
        return fail("size out of range");
    }
    match render_stream(kind, std::io::stdin().lock(), size) {
        Ok(image) => match std::io::stdout().write_all(&image) {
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

fn limit_resources() {
    let _ = rlimit::setrlimit(rlimit::Resource::CPU, CPU_SECONDS, CPU_SECONDS);
    let _ = rlimit::setrlimit(rlimit::Resource::CORE, 0, 0);
    #[cfg(target_os = "linux")]
    let _ = rlimit::setrlimit(
        rlimit::Resource::AS,
        ADDRESS_SPACE_BYTES,
        ADDRESS_SPACE_BYTES,
    );
}
