use std::io::{Read, Write};
use std::process::ExitCode;

use acloud_office::{
    Limits, OfficeError, OfficeKind, Package, UNCONFINED_NOTICE, forbid_file_access, frame_open,
    open, save,
};

const CPU_SECONDS: u64 = 25;
#[cfg(target_os = "linux")]
const ADDRESS_SPACE_BYTES: u64 = 3 * 1024 * 1024 * 1024;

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

fn fail(error: &OfficeError) -> ExitCode {
    let _ = writeln!(std::io::stderr(), "{}: {}", error.code(), error);
    ExitCode::from(2)
}

fn read_all(limit: u64) -> Result<Vec<u8>, OfficeError> {
    let mut bytes = Vec::new();
    std::io::stdin()
        .lock()
        .take(limit + 1)
        .read_to_end(&mut bytes)?;
    if bytes.len() as u64 > limit {
        return Err(OfficeError::Limit("the input is too large".into()));
    }
    Ok(bytes)
}

fn run(arguments: &[String]) -> Result<Vec<u8>, OfficeError> {
    let limits = Limits::STANDARD;
    let [command, kind, rest @ ..] = arguments else {
        return Err(OfficeError::Model(
            "usage: acloud-office <open|save|blank|part> <kind>".into(),
        ));
    };
    let kind =
        OfficeKind::from_argument(kind).ok_or_else(|| OfficeError::Model("unknown kind".into()))?;
    match command.as_str() {
        "open" => {
            let opened = open(kind, read_all(limits.max_source_bytes)?, &limits)?;
            let framed = frame_open(opened)?;
            if framed.len() as u64 > limits.max_model_bytes {
                return Err(OfficeError::Limit("the model is too large".into()));
            }
            Ok(framed)
        }
        "save" => {
            let input = read_all(limits.max_source_bytes + limits.max_model_bytes + 8)?;
            let (head, body) = input
                .split_at_checked(8)
                .ok_or_else(|| OfficeError::Model("no header".into()))?;
            let length = u64::from_be_bytes(
                head.try_into()
                    .map_err(|_| OfficeError::Model("header".into()))?,
            ) as usize;
            let (model, original) = body
                .split_at_checked(length)
                .ok_or_else(|| OfficeError::Model("short input".into()))?;
            let model =
                serde_json::from_slice(model).map_err(|e| OfficeError::Model(e.to_string()))?;
            save(kind, original.to_vec(), &model, &limits)
        }
        "blank" => acloud_office::blank_file(kind),
        "part" => {
            let [name] = rest else {
                return Err(OfficeError::Model("part name".into()));
            };
            let mut package = Package::open(read_all(limits.max_source_bytes)?, limits)?;
            acloud_office::raster_part(&mut package, name)
        }
        _ => Err(OfficeError::Model("unknown command".into())),
    }
}

fn main() -> ExitCode {
    limit_resources();
    if let acloud_office::Confinement::Unavailable(reason) = forbid_file_access() {
        let _ = writeln!(std::io::stderr(), "{UNCONFINED_NOTICE}{reason}");
    }
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    match run(&arguments) {
        Ok(bytes) => match std::io::stdout().write_all(&bytes) {
            Ok(()) => ExitCode::SUCCESS,
            Err(error) => fail(&error.into()),
        },
        Err(error) => fail(&error),
    }
}
