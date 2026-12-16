use std::fmt::Write as _;

use super::blocks::{Item, Line, Weight};
use super::font::{Face, Fonts};
use super::picture::Picture;

pub const PAGE_WIDTH: f32 = 595.0;
pub const PAGE_HEIGHT: f32 = 842.0;
const MARGIN: f32 = 56.0;
const MAX_PAGES: usize = 400;
const MAX_PICTURE_HEIGHT: f32 = 420.0;

fn wrap(text: &str, size: f32, face: &mut Face, limit: f32) -> Vec<Vec<u16>> {
    let mut lines = Vec::new();
    let mut current: Vec<u16> = Vec::new();
    let mut used = 0.0;
    let space = face.cid(' ').unwrap_or(0);
    let space_width = face.width(space, size);
    for word in text.split_whitespace() {
        let cids: Vec<u16> = word.chars().filter_map(|c| face.cid(c)).collect();
        let length: f32 = cids.iter().map(|cid| face.width(*cid, size)).sum();
        if !current.is_empty() && used + space_width + length > limit {
            lines.push(std::mem::take(&mut current));
            used = 0.0;
        }
        if !current.is_empty() {
            current.push(space);
            used += space_width;
        }
        for cid in cids {
            let step = face.width(cid, size);
            if used + step > limit && !current.is_empty() {
                lines.push(std::mem::take(&mut current));
                used = 0.0;
            }
            current.push(cid);
            used += step;
        }
    }
    if !current.is_empty() || lines.is_empty() {
        lines.push(current);
    }
    lines
}

struct Pages {
    streams: Vec<String>,
    current: String,
    y: f32,
}

impl Pages {
    fn finish(&mut self) {
        self.streams.push(std::mem::take(&mut self.current));
        self.y = PAGE_HEIGHT - MARGIN;
    }

    fn full(&self) -> bool {
        self.streams.len() + 1 >= MAX_PAGES
    }

    fn room(&mut self, height: f32) -> bool {
        if self.y - height >= MARGIN {
            return true;
        }
        if self.full() {
            return false;
        }
        self.finish();
        true
    }
}

fn text(pages: &mut Pages, line: &Line, fonts: &mut Fonts) -> bool {
    let leading = line.size * 1.3;
    let (name, face) = match line.weight {
        Weight::Bold => ("F2", &mut fonts.bold),
        Weight::Regular => ("F1", &mut fonts.regular),
    };
    if pages.y < PAGE_HEIGHT - MARGIN {
        pages.y -= line.gap;
    }
    for chunk in wrap(
        &line.text,
        line.size,
        face,
        PAGE_WIDTH - 2.0 * MARGIN - line.indent,
    ) {
        if !pages.room(leading) {
            return false;
        }
        pages.y -= leading;
        let hex: String = chunk.iter().fold(String::new(), |mut hex, cid| {
            let _ = write!(hex, "{cid:04x}");
            hex
        });
        let _ = writeln!(
            pages.current,
            "BT /{name} {:.1} Tf {:.1} {:.1} Td <{hex}> Tj ET",
            line.size,
            MARGIN + line.indent,
            pages.y
        );
    }
    true
}

fn picture(pages: &mut Pages, index: usize, shown: &Picture) -> bool {
    let natural_width = shown.width as f32 * 0.75;
    let natural_height = shown.height as f32 * 0.75;
    let scale = (PAGE_WIDTH - 2.0 * MARGIN)
        .min(natural_width)
        .min(MAX_PICTURE_HEIGHT * natural_width / natural_height.max(1.0))
        / natural_width.max(1.0);
    let (width, height) = (natural_width * scale, natural_height * scale);
    if pages.y < PAGE_HEIGHT - MARGIN {
        pages.y -= 8.0;
    }
    if !pages.room(height) {
        return false;
    }
    pages.y -= height;
    let _ = writeln!(
        pages.current,
        "q {width:.1} 0 0 {height:.1} {MARGIN:.1} {:.1} cm /Im{index} Do Q",
        pages.y
    );
    true
}

pub fn layout(items: &[Item], fonts: &mut Fonts, pictures: &[(i64, Picture)]) -> Vec<String> {
    let mut pages = Pages {
        streams: Vec::new(),
        current: String::new(),
        y: PAGE_HEIGHT - MARGIN,
    };
    for item in items {
        let fits = match item {
            Item::Text(line) => text(&mut pages, line, fonts),
            Item::Image { id, alt } => match pictures.iter().position(|(known, _)| known == id) {
                Some(index) => picture(&mut pages, index, &pictures[index].1),
                None => text(&mut pages, &placeholder(alt), fonts),
            },
        };
        if !fits {
            break;
        }
    }
    pages.finish();
    pages.streams
}

fn placeholder(alt: &str) -> Line {
    Line {
        text: format!("[{alt}]"),
        size: 10.5,
        weight: Weight::Regular,
        indent: 0.0,
        gap: 6.0,
    }
}
