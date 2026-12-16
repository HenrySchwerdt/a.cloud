use std::path::PathBuf;

use app::ts::{GENERATED_FILE, export_api_types};

fn generated_directory() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/js/types")
}

#[test]
fn writes_the_api_types_for_the_web_app() {
    let directory = generated_directory();
    std::fs::create_dir_all(&directory).expect("create the generated directory");

    export_api_types(&directory).expect("export the api types");

    let written = std::fs::read_to_string(directory.join(GENERATED_FILE)).expect("read api.ts");
    assert!(written.contains("export type Me = "));
    assert!(written.contains("id: number"));
    assert!(!written.contains("bigint"));
}
