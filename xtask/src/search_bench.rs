use crate::error::{Error, Result};
use std::io::Write;
use std::path::Path;
use std::process::Command;

const DEFAULT_CHUNKS: &str = "100000";

pub fn run(root: &Path, chunks: Option<&str>, out: &mut impl Write) -> Result<bool> {
    let chunks = chunks.unwrap_or(DEFAULT_CHUNKS);
    if chunks.parse::<u64>().is_err() {
        return Err(Error::new("--chunks needs a number"));
    }
    writeln!(
        out,
        "==> search benchmark on {chunks} generated chunks (DATABASE_URL must point at a PostgreSQL server)"
    )?;
    let status = Command::new("cargo")
        .current_dir(root)
        .env("SEARCH_BENCH_CHUNKS", chunks)
        .args([
            "test",
            "-p",
            "acloud-core",
            "--features",
            "testing",
            "--test",
            "search_bench",
            "--release",
            "--",
            "--ignored",
            "--nocapture",
        ])
        .status()?;

    Ok(status.success())
}
