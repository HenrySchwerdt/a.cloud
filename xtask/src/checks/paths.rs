pub const JS_DIR: &str = "server/resources/js";
pub const PAGES_DIR: &str = "server/resources/js/pages";
pub const GENERATED_TYPES: &str = "server/resources/js/types/api.ts";
pub const HTTP_DIR: &str = "server/resources/js/http/";
pub const TIMER_MODULE: &str = "server/resources/js/ui/timers.ts";
pub const EFFECT_DIR: &str = "server/resources/js/ui/hooks/";
pub const TS_EXTENSIONS: &[&str] = &["ts", "tsx", "mts", "cts"];

pub fn is_test_file(rel: &str) -> bool {
    let name = rel.rsplit('/').next().unwrap_or(rel);
    name.contains(".test.") || name.contains(".spec.") || rel.split('/').any(|p| p == "__tests__")
}

pub const PROTOCOL_PREFIXES: &[&str] = &[
    "/remote.php",
    "/ocs/",
    "/index.php/",
    "/status.php",
    "/.well-known/",
    "/up",
    "/_matrix/",
];
