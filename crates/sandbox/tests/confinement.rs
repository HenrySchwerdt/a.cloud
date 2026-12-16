#![cfg(target_os = "linux")]
#![expect(clippy::expect_used)]

use std::net::{TcpListener, TcpStream};

use acloud_sandbox::{Confinement, confine};

const CHILD_MARKER: &str = "ACLOUD_CONFINED_CHILD";
const UNSUPPORTED_EXIT: i32 = 3;
const OPENED_EXIT: i32 = 4;
const CONNECTED_EXIT: i32 = 5;
const NETWORK_ABI: (u32, u32) = (6, 7);

#[test]
fn a_confined_process_cannot_open_any_file_or_connect() {
    if std::env::var_os(CHILD_MARKER).is_some() {
        confined_child();
    }
    let status = std::process::Command::new(std::env::current_exe().expect("test binary"))
        .args([
            "--exact",
            "a_confined_process_cannot_open_any_file_or_connect",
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

fn kernel_release() -> (u32, u32) {
    let release = std::fs::read_to_string("/proc/sys/kernel/osrelease").unwrap_or_default();
    let mut parts = release
        .split(['.', '-'])
        .map(|p| p.parse::<u32>().unwrap_or(0));

    (parts.next().unwrap_or(0), parts.next().unwrap_or(0))
}

fn confined_child() -> ! {
    let before = std::fs::File::open("/etc/hostname").is_ok()
        || std::fs::File::open("/proc/self/status").is_ok();
    assert!(
        before,
        "the child must be able to open a file before it is confined"
    );
    let listener = TcpListener::bind("127.0.0.1:0").expect("listener");
    let address = listener.local_addr().expect("address");
    if let Confinement::Unavailable(_) = confine() {
        std::process::exit(UNSUPPORTED_EXIT);
    }
    let opened = ["/etc/hostname", "/proc/self/status", "/tmp", "/"]
        .iter()
        .any(|path| std::fs::File::open(path).is_ok());
    if opened {
        std::process::exit(OPENED_EXIT);
    }
    if kernel_release() >= NETWORK_ABI && TcpStream::connect(address).is_ok() {
        std::process::exit(CONNECTED_EXIT);
    }
    std::process::exit(0);
}
