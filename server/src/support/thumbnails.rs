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

    is_small
        && (THUMBNAIL_MIMES.contains(&mime)
            || (Kind::of_mime(mime).is_some() && super::render::available()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn documents_are_only_offered_a_thumbnail_when_a_renderer_exists() {
        assert_eq!(
            can_thumbnail("text/plain", 10),
            super::super::render::available()
        );
        assert!(can_thumbnail("image/png", 10));
        assert!(!can_thumbnail("image/png", i64::MAX));
    }
}
