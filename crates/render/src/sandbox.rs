use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::Duration;

use acloud_sandbox::{Budget, Job};

use crate::{CHILD_BINARY, Kind, RenderError};

const BUDGET: Budget = Budget {
    timeout: Duration::from_secs(15),
    max_output_bytes: 16 * 1024 * 1024,
};

pub async fn render_in_child(kind: Kind, input: &Path, size: u32) -> Result<Vec<u8>, RenderError> {
    render_with(&child_program()?, kind, input, size).await
}

pub fn available() -> bool {
    static FOUND: OnceLock<bool> = OnceLock::new();
    *FOUND.get_or_init(|| child_program().is_ok_and(|path| path.is_file()))
}

pub fn child_program() -> Result<PathBuf, RenderError> {
    Ok(acloud_sandbox::child_program(CHILD_BINARY)?)
}

pub async fn render_with(
    program: &Path,
    kind: Kind,
    input: &Path,
    size: u32,
) -> Result<Vec<u8>, RenderError> {
    std::fs::File::open(input)?;
    let job = Job {
        arguments: vec![kind.argument().to_owned(), size.to_string()],
        prefix: Vec::new(),
        input: Some(input),
    };
    let done = acloud_sandbox::run(program, job, &BUDGET).await?;
    if done.status.success() && !done.stdout.is_empty() {
        Ok(done.stdout)
    } else {
        Err(RenderError::Failed(format!(
            "{}: {}",
            done.status,
            String::from_utf8_lossy(&done.stderr).trim()
        )))
    }
}
