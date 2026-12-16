use std::path::Path;
use std::process::Stdio;
use std::time::Duration;

use tokio::io::AsyncReadExt;
use tokio::process::Command;

use crate::{CHILD_BINARY, Kind, RenderError, UNCONFINED_NOTICE};

const BUILD_DIRECTORY_DEPTH: usize = 5;
const TIMEOUT: Duration = Duration::from_secs(15);
const MAX_OUTPUT_BYTES: u64 = 16 * 1024 * 1024;

pub async fn render_in_child(kind: Kind, input: &Path, size: u32) -> Result<Vec<u8>, RenderError> {
    render_with(&child_program()?, kind, input, size).await
}

fn child_program() -> Result<std::path::PathBuf, RenderError> {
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

pub async fn render_with(
    program: &Path,
    kind: Kind,
    input: &Path,
    size: u32,
) -> Result<Vec<u8>, RenderError> {
    let mut child = Command::new(program)
        .arg(kind.argument())
        .arg(size.to_string())
        .env_clear()
        .stdin(Stdio::from(std::fs::File::open(input)?))
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()?;
    let mut stdout = child.stdout.take();
    let mut stderr = child.stderr.take();

    let outcome = tokio::time::timeout(TIMEOUT, async {
        let mut image = Vec::new();
        let mut errors = Vec::new();
        if let Some(stream) = stdout.as_mut() {
            stream
                .take(MAX_OUTPUT_BYTES)
                .read_to_end(&mut image)
                .await?;
        }
        if let Some(stream) = stderr.as_mut() {
            stream.take(4096).read_to_end(&mut errors).await?;
        }
        let status = child.wait().await?;

        Ok::<_, std::io::Error>((status, image, errors))
    })
    .await;

    match outcome {
        Err(_) => Err(RenderError::TimedOut),
        Ok(Err(error)) => Err(error.into()),
        Ok(Ok((status, image, errors))) if status.success() && !image.is_empty() => {
            note_unconfined(&errors);
            Ok(image)
        }
        Ok(Ok((status, _, errors))) => Err(RenderError::Failed(format!(
            "{status}: {}",
            String::from_utf8_lossy(&errors).trim()
        ))),
    }
}

fn note_unconfined(errors: &[u8]) {
    static NOTED: std::sync::Once = std::sync::Once::new();
    let text = String::from_utf8_lossy(errors);
    if let Some(reason) = text.trim().strip_prefix(UNCONFINED_NOTICE) {
        NOTED.call_once(|| {
            tracing::warn!(%reason, "the preview process runs without file system confinement on this kernel (Landlock is missing), only with CPU and memory limits");
        });
    }
}
