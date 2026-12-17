use std::path::{Path, PathBuf};
use std::time::Duration;

use acloud_sandbox::{Budget, Job};

use crate::{CHILD_BINARY, ExtractError, Kind, MAX_TEXT_BYTES};

const BUDGET: Budget = Budget {
    timeout: Duration::from_secs(30),
    max_output_bytes: (MAX_TEXT_BYTES as u64) + 4096,
};

pub async fn extract_in_child(kind: Kind, input: &Path) -> Result<String, ExtractError> {
    extract_with(&child_program()?, kind, input).await
}

pub fn child_program() -> Result<PathBuf, ExtractError> {
    Ok(acloud_sandbox::child_program(CHILD_BINARY)?)
}

pub async fn extract_with(
    program: &Path,
    kind: Kind,
    input: &Path,
) -> Result<String, ExtractError> {
    std::fs::File::open(input)?;
    let job = Job {
        arguments: vec![kind.argument().to_owned()],
        prefix: Vec::new(),
        input: Some(input),
    };
    let done = acloud_sandbox::run(program, job, &BUDGET).await?;
    if done.status.success() {
        Ok(String::from_utf8_lossy(&done.stdout).into_owned())
    } else {
        Err(ExtractError::Failed(format!(
            "{}: {}",
            done.status,
            String::from_utf8_lossy(&done.stderr).trim()
        )))
    }
}
