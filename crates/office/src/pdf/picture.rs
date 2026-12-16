use std::io::Cursor;

use image::imageops::FilterType;
use image::{DynamicImage, ImageReader, Limits};

use super::file::{File, deflate};

const MAX_SIDE: u32 = 1400;
const MAX_ALLOC: u64 = 192 * 1024 * 1024;

pub struct Picture {
    pub width: u32,
    pub height: u32,
    rgb: Vec<u8>,
    alpha: Option<Vec<u8>>,
}

pub fn decode(bytes: &[u8]) -> Option<Picture> {
    let mut reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .ok()?;
    let mut limits = Limits::default();
    limits.max_image_width = Some(12_000);
    limits.max_image_height = Some(12_000);
    limits.max_alloc = Some(MAX_ALLOC);
    reader.limits(limits);
    let mut image = reader.decode().ok()?;
    if image.width().max(image.height()) > MAX_SIDE {
        image = image.resize(MAX_SIDE, MAX_SIDE, FilterType::Triangle);
    }
    Some(split(&image))
}

fn split(image: &DynamicImage) -> Picture {
    let rgba = image.to_rgba8();
    let mut rgb = Vec::with_capacity(rgba.as_raw().len() / 4 * 3);
    let mut alpha = Vec::with_capacity(rgba.as_raw().len() / 4);
    for pixel in rgba.pixels() {
        rgb.extend_from_slice(&pixel.0[..3]);
        alpha.push(pixel.0[3]);
    }
    let transparent = alpha.iter().any(|value| *value != 255);
    Picture {
        width: rgba.width(),
        height: rgba.height(),
        rgb,
        alpha: transparent.then_some(alpha),
    }
}

impl Picture {
    pub fn write(&self, file: &mut File) -> usize {
        let base = format!(
            "/Type /XObject /Subtype /Image /Width {} /Height {} /BitsPerComponent 8 /Filter /FlateDecode",
            self.width, self.height
        );
        let mask = self.alpha.as_ref().map(|alpha| {
            file.add_stream(&format!("{base} /ColorSpace /DeviceGray"), &deflate(alpha))
        });
        let soft = mask.map_or_else(String::new, |id| format!(" /SMask {id} 0 R"));
        file.add_stream(
            &format!("{base} /ColorSpace /DeviceRGB{soft}"),
            &deflate(&self.rgb),
        )
    }
}
