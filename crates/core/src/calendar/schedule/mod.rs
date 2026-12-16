mod address;
mod deliver;
mod guard;
mod inbox;
mod prepare;

pub use address::{full, is_one_of, key_of, keys_of_user, plain};
pub use inbox::Message;

#[derive(Clone, Debug)]
pub enum Delivery {
    Request {
        to: i64,
        uid: String,
        data: String,
    },
    Cancel {
        to: i64,
        uid: String,
        data: String,
    },
    Reply {
        organizer: i64,
        from_keys: Vec<String>,
        uid: String,
        status: String,
    },
}

#[derive(Clone, Debug)]
pub struct Prepared {
    pub text: Option<String>,
    pub deliveries: Vec<Delivery>,
    pub not_notified: Vec<String>,
}

pub(super) use guard::attendee_guard;
