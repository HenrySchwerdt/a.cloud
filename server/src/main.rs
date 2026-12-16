use std::process::ExitCode;

const NOFILE_TARGET: u64 = 65_536;

#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

fn main() -> ExitCode {
    let _ = rlimit::increase_nofile_limit(NOFILE_TARGET);
    app::configure().run()
}
