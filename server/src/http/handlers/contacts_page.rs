use acloud_api::AddressBookView;
use acloud_core::Cloud;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, contact_views};

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let books: Vec<AddressBookView> = cloud
        .contacts
        .books(account.user.id)
        .await?
        .iter()
        .map(contact_views::book)
        .collect();

    Ok(inertia::render("contacts/Contacts", props! { books }))
}
