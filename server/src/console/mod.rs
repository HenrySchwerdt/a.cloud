mod backup;
mod create_user;
mod healthcheck;
mod serve;
mod chat_upkeep;
mod sweep;

use laravel::console::Commands;

pub use chat_upkeep::chat_upkeep;
pub use sweep::sweep;

pub fn register(commands: &mut Commands) {
    commands
        .add::<serve::Serve>()
        .add::<healthcheck::Healthcheck>()
        .add::<backup::BackupCreate>()
        .add::<backup::BackupRestore>()
        .add::<create_user::CreateUser>();
}
