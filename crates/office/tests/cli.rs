use std::fs;
use std::io::Write;
use std::path::Path;
use std::process::{Command, Output, Stdio};

fn run(output: &Path, input: &[u8]) -> Result<Output, Box<dyn std::error::Error>> {
    let mut child = Command::new(env!("CARGO_BIN_EXE_acloud-office"))
        .arg("create")
        .arg(output)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()?;
    let mut stdin = child.stdin.take().ok_or("missing stdin")?;
    let write = stdin.write_all(input);
    drop(stdin);
    let result = child.wait_with_output()?;
    if result.status.success() {
        write?;
    }
    Ok(result)
}

#[test]
fn creates_document_without_overwriting() -> Result<(), Box<dyn std::error::Error>> {
    let directory = tempfile::tempdir()?;
    let output = directory.path().join("document.docx");
    let first = run(&output, "Hello, 世界".as_bytes())?;
    assert!(
        first.status.success(),
        "{}",
        String::from_utf8_lossy(&first.stderr)
    );
    let bytes = fs::read(&output)?;
    assert!(bytes.starts_with(b"PK"));
    let second = run(&output, b"Replacement")?;
    assert!(!second.status.success());
    assert_eq!(fs::read(&output)?, bytes);
    Ok(())
}

#[test]
fn rejects_invalid_input_before_creating_output() -> Result<(), Box<dyn std::error::Error>> {
    let directory = tempfile::tempdir()?;
    let output = directory.path().join("document.docx");
    for input in [vec![0xff], vec![b'a'; 4 * 1024 * 1024 + 1]] {
        let result = run(&output, &input)?;
        assert!(!result.status.success());
        assert!(!result.stderr.is_empty());
        assert!(!output.exists());
    }
    Ok(())
}

fn pipe(command: &str, input: &[u8]) -> Result<Output, Box<dyn std::error::Error>> {
    let mut child = Command::new(env!("CARGO_BIN_EXE_acloud-office"))
        .arg(command)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()?;
    let mut stdin = child.stdin.take().ok_or("missing stdin")?;
    let write = stdin.write_all(input);
    drop(stdin);
    let result = child.wait_with_output()?;
    if result.status.success() {
        write?;
    }
    Ok(result)
}

#[test]
fn encodes_and_extracts_through_pipes() -> Result<(), Box<dyn std::error::Error>> {
    let input = "Hello, 世界\nSecond line";
    let encoded = pipe("encode", input.as_bytes())?;
    assert!(
        encoded.status.success(),
        "{}",
        String::from_utf8_lossy(&encoded.stderr)
    );
    assert!(encoded.stdout.starts_with(b"PK"));
    let extracted = pipe("extract", &encoded.stdout)?;
    assert!(
        extracted.status.success(),
        "{}",
        String::from_utf8_lossy(&extracted.stderr)
    );
    assert_eq!(extracted.stdout, input.as_bytes());
    Ok(())
}

#[test]
fn rejects_invalid_pipe_inputs() -> Result<(), Box<dyn std::error::Error>> {
    for (command, input) in [
        ("encode", vec![0xff]),
        ("encode", vec![b'a'; 4 * 1024 * 1024 + 1]),
        ("extract", b"invalid".to_vec()),
        ("extract", vec![0; 8 * 1024 * 1024 + 1]),
    ] {
        let result = pipe(command, &input)?;
        assert!(!result.status.success());
        assert!(result.stdout.is_empty());
        assert!(!result.stderr.is_empty());
    }
    Ok(())
}
