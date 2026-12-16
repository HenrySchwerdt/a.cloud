mod backup;
mod create_user;
mod healthcheck;
mod meetings;
mod serve;
mod sweep;

use laravel::console::Commands;

pub use meetings::expire_requests;
pub use sweep::sweep;

pub fn register(commands: &mut Commands) {
    commands
        .add::<serve::Serve>()
        .add::<healthcheck::Healthcheck>()
        .add::<backup::BackupCreate>()
        .add::<backup::BackupRestore>()
        .add::<create_user::CreateUser>();
}
