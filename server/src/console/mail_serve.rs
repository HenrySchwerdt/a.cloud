use std::sync::Arc;

use acloud_core::Cloud;
use acloud_mail::imap::{self, ImapContext, TlsMode};
use acloud_mail::outbound::{DeliveryConfig, Worker};
use acloud_mail::smtp::{Config, KeyOpener, Role, Server, Shutdown, shutdown_channel};
use acloud_mail::{Dns, tls};
use laravel::Application;
use laravel::console::{Console, clap, command};
use tokio::net::TcpListener;

use crate::config::MailConfig;
use crate::identity::vault;

#[derive(clap::Parser)]
#[command(
    name = "mail:serve",
    about = "Receive and send mail over SMTP and deliver the outbound queue"
)]
pub(super) struct MailServe;

#[command(long_running)]
impl MailServe {
    async fn handle(self, app: &Application, console: &mut Console) -> laravel::Result<u8> {
        let settings = app.config().section::<MailConfig>();
        let problems = settings.problems();
        if !problems.is_empty() {
            for problem in &problems {
                console.error(problem);
            }
            return Ok(1);
        }
        let cloud = laravel::resolve::<Cloud>().await?;
        let Some(config) = build(settings, console) else {
            return Ok(1);
        };
        let (stop, shutdown) = shutdown_channel();
        let framework = console.trap_shutdown()?;
        tokio::spawn(async move {
            framework.wait().await;
            let _ = stop.send(true);
        });
        let server = Server::new((*cloud).clone(), Arc::new(config), shutdown.clone());
        let mut tasks = tokio::task::JoinSet::new();
        spawn_smtp(settings, &server, console, &mut tasks).await?;
        spawn_imap(settings, &cloud, &shutdown, console, &mut tasks).await?;
        let worker = Worker::new((*cloud).clone(), Arc::new(delivery(settings)?), shutdown);
        tasks.spawn(async move {
            worker.run().await;
            Ok(())
        });
        while let Some(done) = tasks.join_next().await {
            if let Ok(Err(error)) = done {
                console.error(format!("a mail listener stopped: {error}"));
            }
        }
        Ok(0)
    }
}

type Tasks = tokio::task::JoinSet<std::io::Result<()>>;

async fn spawn_smtp(
    settings: &MailConfig,
    server: &Server,
    console: &mut Console,
    tasks: &mut Tasks,
) -> laravel::Result<()> {
    for (port, role, implicit) in [
        (settings.smtp_port, Role::Inbound, false),
        (settings.submission_port, Role::Submission, false),
        (settings.submissions_port, Role::Submission, true),
    ] {
        if port == 0 {
            continue;
        }
        let listener = TcpListener::bind((settings.listen_host.as_str(), port)).await?;
        console.info(format!("Mail listening on {}", listener.local_addr()?));
        let server = server.clone();
        tasks.spawn(async move { server.serve(listener, role, implicit).await });
    }
    Ok(())
}

async fn spawn_imap(
    settings: &MailConfig,
    cloud: &Cloud,
    shutdown: &Shutdown,
    console: &mut Console,
    tasks: &mut Tasks,
) -> laravel::Result<()> {
    for (port, mode) in [
        (settings.imap_port, TlsMode::StartTls),
        (settings.imaps_port, TlsMode::Implicit),
    ] {
        let Some(tls) = imap_tls(settings, port) else {
            continue;
        };
        let listener = TcpListener::bind((settings.listen_host.as_str(), port)).await?;
        console.info(format!("IMAP listening on {}", listener.local_addr()?));
        let context = ImapContext::new(cloud.clone(), tls?, mode);
        let mut stop = shutdown.clone();
        tasks.spawn(async move {
            imap::serve(listener, context, async move { stop.wait().await }).await;
            Ok(())
        });
    }
    Ok(())
}

fn keys() -> KeyOpener {
    Arc::new(|sealed| vault::open(sealed).ok())
}

fn build(settings: &MailConfig, console: &mut Console) -> Option<Config> {
    let dns = match Dns::system() {
        Ok(dns) => dns,
        Err(error) => {
            console.error(format!("the DNS resolver cannot start: {error}"));
            return None;
        }
    };
    let mut config = Config::new(&settings.hostname, dns, keys());
    config.messages_per_hour = settings.messages_per_hour;
    config.recipients_per_hour = settings.recipients_per_hour;
    if let (Some(cert), Some(key)) = (&settings.tls_cert, &settings.tls_key) {
        match tls::acceptor(cert, key) {
            Ok(acceptor) => config.tls = Some(acceptor),
            Err(error) => {
                console.error(format!("the TLS certificate cannot be loaded: {error}"));
                return None;
            }
        }
    }
    Some(config)
}

fn imap_tls(settings: &MailConfig, port: u16) -> Option<laravel::Result<Arc<tls::ServerConfig>>> {
    let (Some(cert), Some(key)) = (&settings.tls_cert, &settings.tls_key) else {
        return None;
    };
    (port != 0).then(|| {
        tls::server_config(cert, key).map_err(|error| laravel::Error::msg(error.to_string()))
    })
}

fn delivery(settings: &MailConfig) -> laravel::Result<DeliveryConfig> {
    let dns = Dns::system().map_err(laravel::Error::msg)?;
    let mut config = DeliveryConfig::new(&settings.hostname, dns);
    config.smtp_port = settings.delivery_port;
    config.keys = Some(keys());
    config.relay = settings.relay();
    Ok(config)
}
