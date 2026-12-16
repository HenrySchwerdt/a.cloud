#![cfg(target_os = "linux")]

use acloud_render::{Confinement, forbid_file_access};

const CHILD_MARKER: &str = "ACLOUD_CONFINED_CHILD";
const UNSUPPORTED_EXIT: i32 = 3;
const OPENED_EXIT: i32 = 4;

#[test]
fn a_confined_process_cannot_open_any_file() {
    if std::env::var_os(CHILD_MARKER).is_some() {
        confined_child();
    }
    let status = std::process::Command::new(std::env::current_exe().expect("test binary"))
        .args([
            "--exact",
            "a_confined_process_cannot_open_any_file",
            "--nocapture",
        ])
        .env(CHILD_MARKER, "1")
        .status()
        .expect("child");

    match status.code() {
        Some(0) => {}
        Some(UNSUPPORTED_EXIT) if std::env::var_os("CI").is_some() => {
            panic!("this kernel has no Landlock, and in CI that proof must run")
        }
        Some(UNSUPPORTED_EXIT) => eprintln!("skipped: this kernel has no Landlock"),
        other => panic!("the confined child ended with {other:?}"),
    }
}

fn confined_child() -> ! {
    let before = std::fs::File::open("/etc/hostname").is_ok()
        || std::fs::File::open("/proc/self/status").is_ok();
    assert!(
        before,
        "the child must be able to open a file before it is confined"
    );
    if let Confinement::Unavailable(_) = forbid_file_access() {
        std::process::exit(UNSUPPORTED_EXIT);
    }
    let opened = ["/etc/hostname", "/proc/self/status", "/tmp", "/"]
        .iter()
        .any(|path| std::fs::File::open(path).is_ok());
    std::process::exit(if opened { OPENED_EXIT } else { 0 });
}
