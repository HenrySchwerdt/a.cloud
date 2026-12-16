use super::render::{Kind, MAX_SOURCE_BYTES};

const THUMBNAIL_MIMES: [&str; 6] = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/bmp",
    "image/tiff",
];

pub fn can_thumbnail(mime: &str, size: i64) -> bool {
    let is_small = u64::try_from(size).is_ok_and(|bytes| bytes <= MAX_SOURCE_BYTES);

    is_small && (THUMBNAIL_MIMES.contains(&mime) || Kind::of_mime(mime).is_some())
}
