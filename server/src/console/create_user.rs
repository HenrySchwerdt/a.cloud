use acloud_core::Cloud;
use acloud_core::users::NewUser;
use laravel::console::{Console, clap, command};
use laravel::prelude::Inject;

#[derive(clap::Parser)]
#[command(
    name = "user:create",
    about = "Create a user, or the first administrator"
)]
pub(super) struct CreateUser {
    #[arg(help = "The login name")]
    username: String,
    #[arg(long, help = "Shown in the interface, defaults to the login name")]
    display_name: Option<String>,
    #[arg(long)]
    email: Option<String>,
    #[arg(long, help = "Make the user an administrator")]
    admin: bool,
    #[arg(long, help = "Asked for when left out")]
    password: Option<String>,
}

#[command]
impl CreateUser {
    async fn handle(self, cloud: Inject<Cloud>, console: &mut Console) -> laravel::Result<u8> {
        let password = match self.password {
            Some(password) => password,
            None => console.password("Password").await?,
        };
        let new = NewUser {
            display_name: self.display_name.unwrap_or_default(),
            username: self.username,
            email: self.email,
            password,
            is_admin: self.admin,
            quota_bytes: None,
        };
        match cloud.users.create(new).await {
            Ok(user) => {
                console.success(format!("User `{}` created.", user.username));
                Ok(0)
            }
            Err(error) => {
                console.error(error.to_string());
                Ok(1)
            }
        }
    }
}
