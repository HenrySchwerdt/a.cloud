mod error;
mod host;
mod kind;
mod merge;
mod policy;
mod rels;

#[cfg(feature = "document")]
mod document;

pub use error::EditorError;
pub use host::{CommandDescriptor, Editor, Outcome, Raster};
pub use kind::{Kind, open};
pub use merge::merge_package;
pub use policy::{Refusal, refusal};

#[cfg(feature = "document")]
pub use document::DocumentEditor;

#[cfg(feature = "document")]
pub fn add_font(bytes: Vec<u8>) -> usize {
    wordcraft_fonts::FontDb::global().add_font(bytes)
}
