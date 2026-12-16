use laravel::Application;
use laravel::console::{Console, clap, command};
use tokio::io::AsyncReadExt;
use tokio::net::TcpStream;

use crate::config::MailConfig;

#[derive(clap::Parser)]
#[command(
    name = "mail:healthcheck",
    about = "Exit with status 0 when the mail server greets on its SMTP port"
)]
pub(super) struct MailHealthcheck;

#[command]
impl MailHealthcheck {
    async fn handle(self, app: &Application, console: &mut Console) -> laravel::Result<u8> {
        let settings = app.config().section::<MailConfig>();
        let port = [
            settings.smtp_port,
            settings.submission_port,
            settings.submissions_port,
        ]
        .into_iter()
        .find(|port| *port != 0);
        let Some(port) = port else {
            console.error("no mail port is switched on");
            return Ok(1);
        };
        match greeting(port).await {
            Ok(true) => Ok(0),
            Ok(false) => {
                console.error("the mail server did not greet");
                Ok(1)
            }
            Err(error) => {
                console.error(format!("the mail server is unreachable: {error}"));
                Ok(1)
            }
        }
    }
}

async fn greeting(port: u16) -> std::io::Result<bool> {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).await?;
    let mut head = [0_u8; 3];
    stream.read_exact(&mut head).await?;
    Ok(&head == b"220")
}
