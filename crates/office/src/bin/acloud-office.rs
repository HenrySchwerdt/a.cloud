use std::ffi::OsStr;
use std::io::{self, Read, Write};
use std::path::Path;
use std::process::ExitCode;

const MAX_INPUT_BYTES: u64 = 4 * 1024 * 1024;
const MAX_DOCX_BYTES: u64 = 8 * 1024 * 1024;

fn read_input(limit: u64) -> Result<Vec<u8>, String> {
    let mut input = Vec::new();
    io::stdin()
        .take(limit + 1)
        .read_to_end(&mut input)
        .map_err(|error| format!("cannot read stdin: {error}"))?;
    if input.len() as u64 > limit {
        return Err(format!(
            "stdin exceeds the {} MiB limit",
            limit / (1024 * 1024)
        ));
    }
    Ok(input)
}

fn encode() -> Result<Vec<u8>, String> {
    let input = read_input(MAX_INPUT_BYTES)?;
    let text = String::from_utf8(input).map_err(|error| format!("stdin must be UTF-8: {error}"))?;
    acloud_office::create_docx(&text).map_err(|error| format!("cannot create document: {error}"))
}

fn write_stdout(bytes: &[u8]) -> Result<(), String> {
    let mut stdout = io::stdout().lock();
    stdout
        .write_all(bytes)
        .and_then(|()| stdout.flush())
        .map_err(|error| format!("cannot write stdout: {error}"))
}

fn create(output: &Path) -> Result<(), String> {
    let document = encode()?;
    let directory = output
        .parent()
        .filter(|path| !path.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    let mut file = tempfile::NamedTempFile::new_in(directory).map_err(|error| {
        format!(
            "cannot create temporary file for {}: {error}",
            output.display()
        )
    })?;
    file.write_all(&document)
        .and_then(|()| file.flush())
        .map_err(|error| format!("cannot finish writing {}: {error}", output.display()))?;
    file.persist_noclobber(output)
        .map_err(|error| format!("cannot create {}: {error}", output.display()))?;
    Ok(())
}

fn run() -> Result<(), String> {
    let args: Vec<_> = std::env::args_os().skip(1).collect();
    match args.as_slice() {
        [command, output] if command == OsStr::new("create") => create(Path::new(output)),
        [command] if command == OsStr::new("encode") => write_stdout(&encode()?),
        [command] if command == OsStr::new("extract") => {
            let input = read_input(MAX_DOCX_BYTES)?;
            let text = acloud_office::read_docx(&input)
                .map_err(|error| format!("cannot read document: {error}"))?;
            write_stdout(text.as_bytes())
        }
        [command] if command == OsStr::new("import-json") => {
            let input = read_input(MAX_DOCX_BYTES)?;
            let doc = acloud_office::read_rich(&input).map_err(|e|e.to_string())?;
            let data = serde_json::to_vec(&doc).map_err(|e|e.to_string())?;
            write_stdout(&data)
        }
        [command] if command == OsStr::new("export-json") => {
            let input = read_input(MAX_INPUT_BYTES)?;
            let doc = serde_json::from_slice(&input).map_err(|e|e.to_string())?;
            let data = acloud_office::write_rich(&doc).map_err(|e|e.to_string())?;
            write_stdout(&data)
        }
        _ => Err("usage: acloud-office create <output.docx> | encode | extract | import-json | export-json".into()),
    }
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            let _ = writeln!(io::stderr().lock(), "{error}");
            ExitCode::FAILURE
        }
    }
}
