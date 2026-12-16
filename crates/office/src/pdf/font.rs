use std::collections::BTreeMap;
use std::fmt::Write as _;

use subsetter::GlyphRemapper;
use ttf_parser::Face as Parsed;

use super::file::{File, deflate};

const REGULAR: &[u8] = include_bytes!("../../fonts/LiberationSans-Regular.ttf");
const BOLD: &[u8] = include_bytes!("../../fonts/LiberationSans-Bold.ttf");

pub struct Face {
    data: &'static [u8],
    parsed: Parsed<'static>,
    glyphs: GlyphRemapper,
    chars: BTreeMap<u16, char>,
    widths: BTreeMap<u16, u16>,
}

pub struct Fonts {
    pub regular: Face,
    pub bold: Face,
}

impl Fonts {
    pub fn new() -> Option<Self> {
        Some(Self {
            regular: Face::new(REGULAR)?,
            bold: Face::new(BOLD)?,
        })
    }
}

fn clean(character: char) -> Option<char> {
    match character {
        '\t' | '\u{a0}' | '\u{2007}' | '\u{202f}' => Some(' '),
        '\u{200b}'..='\u{200f}' | '\u{feff}' | '\u{ad}' => None,
        other if other.is_control() => None,
        other => Some(other),
    }
}

fn utf16_hex(character: char) -> String {
    let mut units = [0u16; 2];
    character
        .encode_utf16(&mut units)
        .iter()
        .fold(String::new(), |mut hex, unit| {
            let _ = write!(hex, "{unit:04X}");
            hex
        })
}

impl Face {
    fn new(data: &'static [u8]) -> Option<Self> {
        let parsed = Parsed::parse(data, 0).ok()?;
        Some(Self {
            data,
            parsed,
            glyphs: GlyphRemapper::new(),
            chars: BTreeMap::new(),
            widths: BTreeMap::new(),
        })
    }

    pub fn cid(&mut self, character: char) -> Option<u16> {
        let character = clean(character)?;
        let Some(glyph) = self.parsed.glyph_index(character) else {
            return Some(0);
        };
        let cid = self.glyphs.remap(glyph.0);
        if let std::collections::btree_map::Entry::Vacant(slot) = self.widths.entry(cid) {
            let units = u32::from(self.parsed.glyph_hor_advance(glyph).unwrap_or(500)) * 1000
                / u32::from(self.parsed.units_per_em());
            slot.insert(u16::try_from(units).unwrap_or(1000));
            self.chars.insert(cid, character);
        }
        Some(cid)
    }

    pub fn width(&self, cid: u16, size: f32) -> f32 {
        f32::from(self.widths.get(&cid).copied().unwrap_or(556)) * size / 1000.0
    }

    fn to_unicode(&self) -> String {
        let mut cmap = String::from(
            "/CIDInit /ProcSet findresource begin 12 dict begin begincmap\n/CMapName /Adobe-Identity-UCS def /CMapType 2 def\n1 begincodespacerange <0000> <FFFF> endcodespacerange\n",
        );
        let entries: Vec<(&u16, &char)> = self.chars.iter().collect();
        for chunk in entries.chunks(100) {
            let _ = writeln!(cmap, "{} beginbfchar", chunk.len());
            for (cid, character) in chunk {
                let _ = writeln!(cmap, "<{cid:04X}> <{}>", utf16_hex(**character));
            }
            cmap.push_str("endbfchar\n");
        }
        cmap.push_str("endcmap CMapName currentdict /CMap defineresource pop end end");
        cmap
    }

    fn widths_array(&self) -> String {
        self.widths
            .iter()
            .fold(String::new(), |mut out, (cid, width)| {
                let _ = write!(out, "{cid} [{width}] ");
                out
            })
    }

    pub fn write(&self, file: &mut File, name: &str) -> Option<usize> {
        let subset = subsetter::subset(self.data, 0, &self.glyphs).ok()?;
        let length = subset.len();
        let font_file = file.add_stream(
            &format!("/Length1 {length} /Filter /FlateDecode"),
            &deflate(&subset),
        );
        let scale = 1000.0 / f32::from(self.parsed.units_per_em());
        let bounds = self.parsed.global_bounding_box();
        let descriptor = file.add_text(&format!(
            "<< /Type /FontDescriptor /FontName /{name} /Flags 4 /FontBBox [{} {} {} {}] /ItalicAngle 0 /Ascent {} /Descent {} /CapHeight 700 /StemV 80 /FontFile2 {font_file} 0 R >>",
            f32::from(bounds.x_min) * scale,
            f32::from(bounds.y_min) * scale,
            f32::from(bounds.x_max) * scale,
            f32::from(bounds.y_max) * scale,
            f32::from(self.parsed.ascender()) * scale,
            f32::from(self.parsed.descender()) * scale,
        ));
        let cid_font = file.add_text(&format!(
            "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /{name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor {descriptor} 0 R /DW 556 /W [{}] /CIDToGIDMap /Identity >>",
            self.widths_array()
        ));
        let unicode = file.add_stream(
            "/Filter /FlateDecode",
            &deflate(self.to_unicode().as_bytes()),
        );
        Some(file.add_text(&format!(
            "<< /Type /Font /Subtype /Type0 /BaseFont /{name} /Encoding /Identity-H /DescendantFonts [{cid_font} 0 R] /ToUnicode {unicode} 0 R >>"
        )))
    }
}
