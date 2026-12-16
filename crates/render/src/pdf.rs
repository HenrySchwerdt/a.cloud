use hayro::hayro_interpret::InterpreterSettings;
use hayro::hayro_syntax::Pdf;
use hayro::{RenderSettings, render_pdf as render_pages};
use image::codecs::webp::WebPEncoder;
use image::{ExtendedColorType, ImageEncoder};

use crate::RenderError;

const MAX_PAGE_POINTS: f32 = 14_400.0;
const MAX_SCALE: f32 = 8.0;

pub fn render_pdf(bytes: Vec<u8>, size: u32) -> Result<Vec<u8>, RenderError> {
    let pdf = Pdf::new(bytes).map_err(|error| RenderError::Unsupported(format!("{error:?}")))?;
    let page = pdf
        .pages()
        .first()
        .ok_or_else(|| RenderError::Unsupported("the document has no page".to_owned()))?;
    let (width, height) = page.render_dimensions();
    let longest = width.max(height);
    if !(width.is_finite() && height.is_finite())
        || width < 1.0
        || height < 1.0
        || longest > MAX_PAGE_POINTS
    {
        return Err(RenderError::Unsupported(
            "the page size is not acceptable".to_owned(),
        ));
    }
    let scale = (size as f32 / longest).min(MAX_SCALE);
    let pixmaps = render_pages(
        &pdf,
        scale,
        InterpreterSettings::default(),
        &RenderSettings::default(),
        Some(0..=0),
    )
    .ok_or_else(|| RenderError::Failed("nothing was rendered".to_owned()))?;
    let pixmap = pixmaps
        .first()
        .ok_or_else(|| RenderError::Failed("nothing was rendered".to_owned()))?;

    let mut out = Vec::new();
    WebPEncoder::new_lossless(&mut out)
        .write_image(
            pixmap.data_as_u8_slice(),
            u32::from(pixmap.width()),
            u32::from(pixmap.height()),
            ExtendedColorType::Rgba8,
        )
        .map_err(|error| RenderError::Failed(error.to_string()))?;

    Ok(out)
}
