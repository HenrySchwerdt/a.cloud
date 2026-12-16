mod compose;
mod read;
mod send;

pub use compose::{Attachment, ComposeError, Outgoing, Recipient, build, recipient, validate};
pub use read::{Parsed, Part, Person, attachment, has_remote_content, inline_images, parse};
pub use send::{SendError, SendReport, WebMail};
