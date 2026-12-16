#[tokio::main]
async fn main() -> std::process::ExitCode {
    acloud_embed::service::run().await
}
