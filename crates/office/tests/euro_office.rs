use std::error::Error;
use std::fs;
use std::path::PathBuf;
use std::process::Command;

use acloud_office::create_docx;

#[test]
#[ignore = "requires a trusted local Euro-Office x2t via ACLOUD_X2T"]
fn euro_office_reads_generated_docx() -> Result<(), Box<dyn Error>> {
    let executable = PathBuf::from(
        std::env::var_os("ACLOUD_X2T").ok_or("ACLOUD_X2T must point to a trusted local x2t")?,
    );
    if !executable.is_absolute() || !executable.is_file() {
        return Err("ACLOUD_X2T must be an absolute path to a local x2t executable".into());
    }
    let directory = tempfile::tempdir()?;
    let input = directory.path().join("sample.docx");
    let output = directory.path().join("sample.txt");
    let marker = "AcloudCompatibilityMarker";
    fs::write(&input, create_docx(&format!("Hello & welcome\n{marker}"))?)?;
    let result = Command::new(executable)
        .arg(&input)
        .arg(&output)
        .output()
        .map_err(|error| format!("Failed to run x2t: {error}"))?;
    if !result.status.success() {
        return Err(format!(
            "x2t failed with {}: stdout: {} stderr: {}",
            result.status,
            String::from_utf8_lossy(&result.stdout),
            String::from_utf8_lossy(&result.stderr)
        )
        .into());
    }
    let converted =
        fs::read(&output).map_err(|error| format!("Cannot read x2t output: {error}"))?;
    if !String::from_utf8_lossy(&converted).contains(marker) {
        return Err("x2t output does not contain the expected text marker".into());
    }
    Ok(())
}
