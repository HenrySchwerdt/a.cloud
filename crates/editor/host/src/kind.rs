use crate::{Editor, EditorError};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Document,
    Presentation,
    Spreadsheet,
    Pdf,
}

impl Kind {
    pub fn parse(tag: &str) -> Option<Kind> {
        match tag {
            "document" => Some(Kind::Document),
            "presentation" => Some(Kind::Presentation),
            "spreadsheet" => Some(Kind::Spreadsheet),
            "pdf" => Some(Kind::Pdf),
            _ => None,
        }
    }
}

pub fn open(kind: Kind, name: &str, bytes: &[u8]) -> Result<Box<dyn Editor>, EditorError> {
    match kind {
        #[cfg(feature = "document")]
        Kind::Document => Ok(Box::new(crate::DocumentEditor::open(name, bytes)?)),
        #[cfg(feature = "presentation")]
        Kind::Presentation => Ok(Box::new(crate::PresentationEditor::open(name, bytes)?)),
        #[cfg(feature = "spreadsheet")]
        Kind::Spreadsheet => Ok(Box::new(crate::SpreadsheetEditor::open(name, bytes)?)),
        other => {
            let _ = (name, bytes);
            Err(EditorError::Unsupported(format!(
                "{other:?} is not built into this editor"
            )))
        }
    }
}
