mod align;
mod blank;
mod child;
mod content_types;
mod docx;
mod docx_ids;
mod editor_child;
mod engine;
mod error;
mod limits;
mod model;
mod package;
mod pdf;
mod plain;
mod pptx;
mod rels;
mod xlsx;
mod xml;

pub use acloud_editor_protocol::Op as EditorOp;
pub use align::{IdMap, align_ids};
pub use child::{
    CHILD_BINARY, Saved, blank_in_child, child_program, open_in_child, part_in_child,
    run as run_child, save_in_child,
};
pub use docx::BlockReport;
pub use editor_child::{EDITOR_BINARY, checkpoint_in_child, editor_program};
pub use engine::{
    OpenMeta, Opened, blank as blank_file, document_report, frame_open, frame_saved, open,
    raster_part, save, split_open, split_saved,
};
pub use error::{OfficeError, Result};
pub use limits::Limits;
pub use model::*;
pub use package::Package;
pub use pdf::{MAX_PICTURES, document_pdf, documents_pdf, pdf_image_ids};
pub use plain::plain_document;
pub use xlsx::apply_patch;
pub use xml::{canonical, parse_xml};

pub fn semantic_eq(left: &str, right: &str) -> bool {
    let limits = Limits::STANDARD;
    match (parse_xml(left, &limits), parse_xml(right, &limits)) {
        (Ok(a), Ok(b)) => docx::normalized(&a) == docx::normalized(&b),
        _ => false,
    }
}
