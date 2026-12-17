mod color;
mod deck;
mod geometry;
mod notes;
mod shape_build;
mod shape_effects;
mod shape_table;
mod shape_write;
mod shapes;
mod slide_save;
mod structure;
mod table_structure;
mod template;
mod text;
mod text_styles;
mod text_write;
mod writer;

use crate::engine::Opened;
use crate::error::Result;
use crate::limits::Limits;
use crate::model::{KeptContent, OfficeModel, PresentationModel};
use crate::package::Package;

pub fn mime_of(extension: &str) -> &'static str {
    match extension.to_ascii_lowercase().as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        _ => "application/octet-stream",
    }
}

pub fn open(package: &mut Package, limits: &Limits) -> Result<Opened> {
    let deck = deck::analyze(package, limits)?;
    let kept = kept_content(package);
    let read_only = package
        .read_text(&deck.part)
        .ok()
        .filter(|xml| xml.contains("modifyVerifier"))
        .map(|_| "presentation_protected".to_owned());
    Ok(Opened {
        model: OfficeModel::Presentation(deck.model),
        kept,
        read_only,
        has_macros: false,
    })
}

fn kept_content(package: &Package) -> Vec<KeptContent> {
    let mut out = Vec::new();
    let names = package.names();
    for (prefix, feature) in [
        ("ppt/charts/", "chart"),
        ("ppt/embeddings/", "embedded object"),
        ("ppt/diagrams/", "diagram"),
        ("ppt/media/", "media"),
        ("ppt/vbaProject", "macros"),
        ("ppt/comments/", "comments"),
        ("ppt/tags/", "tags"),
    ] {
        let count = names.iter().filter(|n| n.starts_with(prefix)).count();
        if let Some(first) = names.iter().find(|n| n.starts_with(prefix)) {
            out.push(KeptContent {
                feature: feature.to_owned(),
                part: first.clone(),
                count: count as u64,
            });
        }
    }
    out
}

pub fn save(package: &mut Package, model: &PresentationModel, limits: &Limits) -> Result<()> {
    let mut deck = deck::analyze(package, limits)?;
    if deck.model == *model {
        return Ok(());
    }
    structure::validate(&deck, model)?;
    structure::apply(package, &mut deck, model)
}

pub fn blank() -> Result<Vec<u8>> {
    crate::blank::zip_parts(&template::PARTS)
}
