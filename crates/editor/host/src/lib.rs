#[cfg(feature = "document")]
mod anchor;
mod classify;
#[cfg(feature = "document")]
mod committed;
#[cfg(feature = "document")]
mod diff;
mod error;
mod host;
mod kind;
mod merge;
mod policy;
mod rels;

#[cfg(feature = "document")]
mod document;

pub use classify::collab_class;
pub use error::EditorError;
pub use host::{CommandDescriptor, CommittedOp, Editor, Outcome, PendingOp, Raster};
pub use kind::{Kind, open};
pub use merge::merge_package;
pub use policy::{Refusal, refusal};

#[cfg(feature = "document")]
pub use anchor::Anchor;
#[cfg(feature = "document")]
pub use document::DocumentEditor;

#[cfg(feature = "document")]
pub fn add_font(bytes: Vec<u8>) -> usize {
    wordcraft_fonts::FontDb::global().add_font(bytes)
}
