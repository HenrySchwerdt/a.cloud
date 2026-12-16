use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::time::Duration;

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::process::Command;

use crate::error::{OfficeError, Result};
use crate::model::OfficeKind;

pub const CHILD_BINARY: &str = "acloud-office";
pub const UNCONFINED_NOTICE: &str = "unconfined: ";
const BUILD_DIRECTORY_DEPTH: usize = 5;
const TIMEOUT: Duration = Duration::from_secs(30);
const MAX_OUTPUT_BYTES: u64 = 160 * 1024 * 1024;

pub fn child_program() -> Result<PathBuf> {
    let current = std::env::current_exe()?;
    let beside = current.with_file_name(CHILD_BINARY);

    Ok(current
        .ancestors()
        .skip(1)
        .take(BUILD_DIRECTORY_DEPTH)
        .map(|directory| directory.join(CHILD_BINARY))
        .find(|path| path.is_file())
        .unwrap_or(beside))
}

pub struct Job<'a> {
    pub arguments: Vec<String>,
    pub prefix: Vec<u8>,
    pub input: Option<&'a Path>,
}

pub async fn run(program: &Path, job: Job<'_>) -> Result<Vec<u8>> {
    let mut child = Command::new(program)
        .args(&job.arguments)
        .env_clear()
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()?;
    let mut stdin = child.stdin.take();
    let mut stdout = child.stdout.take();
    let mut stderr = child.stderr.take();
    let outcome = tokio::time::timeout(TIMEOUT, async {
        let feed = async {
            if let Some(mut pipe) = stdin.take() {
                let _ = pipe.write_all(&job.prefix).await;
                if let Some(path) = job.input
                    && let Ok(mut file) = tokio::fs::File::open(path).await
                {
                    let _ = tokio::io::copy(&mut file, &mut pipe).await;
                }
                let _ = pipe.shutdown().await;
            }
        };
        let collect = async {
            let mut out = Vec::new();
            let mut errors = Vec::new();
            if let Some(stream) = stdout.as_mut() {
                stream.take(MAX_OUTPUT_BYTES).read_to_end(&mut out).await?;
            }
            if let Some(stream) = stderr.as_mut() {
                stream.take(4096).read_to_end(&mut errors).await?;
            }
            Ok::<_, std::io::Error>((out, errors))
        };
        let (_, collected) = tokio::join!(feed, collect);
        let (out, errors) = collected?;
        let status = child.wait().await?;
        Ok::<_, std::io::Error>((status, out, errors))
    })
    .await;
    match outcome {
        Err(_) => Err(OfficeError::TimedOut),
        Ok(Err(error)) => Err(error.into()),
        Ok(Ok((status, out, _))) if status.success() => Ok(out),
        Ok(Ok((status, _, errors))) => Err(failure(
            &String::from_utf8_lossy(&errors),
            &status.to_string(),
        )),
    }
}

fn failure(errors: &str, status: &str) -> OfficeError {
    let line = errors
        .lines()
        .find(|l| !l.starts_with(UNCONFINED_NOTICE))
        .unwrap_or_default();
    match line.split_once(": ") {
        Some((code, message)) if code.chars().all(|c| c.is_ascii_lowercase()) => {
            OfficeError::from_code(code, message)
        }
        _ => OfficeError::Child(format!("{status} {line}")),
    }
}

fn kind_args(command: &str, kind: OfficeKind) -> Vec<String> {
    vec![command.to_owned(), kind.argument().to_owned()]
}

pub async fn open_in_child(program: &Path, kind: OfficeKind, input: &Path) -> Result<Vec<u8>> {
    run(
        program,
        Job {
            arguments: kind_args("open", kind),
            prefix: Vec::new(),
            input: Some(input),
        },
    )
    .await
}

pub async fn save_in_child(
    program: &Path,
    kind: OfficeKind,
    original: &Path,
    model_json: &[u8],
) -> Result<Vec<u8>> {
    let mut prefix = (model_json.len() as u64).to_be_bytes().to_vec();
    prefix.extend_from_slice(model_json);
    run(
        program,
        Job {
            arguments: kind_args("save", kind),
            prefix,
            input: Some(original),
        },
    )
    .await
}

pub async fn blank_in_child(program: &Path, kind: OfficeKind) -> Result<Vec<u8>> {
    run(
        program,
        Job {
            arguments: kind_args("blank", kind),
            prefix: Vec::new(),
            input: None,
        },
    )
    .await
}

pub async fn part_in_child(
    program: &Path,
    kind: OfficeKind,
    input: &Path,
    part: &str,
) -> Result<Vec<u8>> {
    let mut arguments = kind_args("part", kind);
    arguments.push(part.to_owned());
    run(
        program,
        Job {
            arguments,
            prefix: Vec::new(),
            input: Some(input),
        },
    )
    .await
}
