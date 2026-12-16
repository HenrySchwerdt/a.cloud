use std::fmt::Write;

pub const HEAD_BYTES: u64 = 16 * 1024;
const MAX_LINES: usize = 46;
const LINE_WIDTH: usize = 78;
const PAGE_WIDTH: u32 = 460;
const PAGE_HEIGHT: u32 = 600;
const FONT_SIZE: u32 = 8;
const LEADING: u32 = 11;
const MARGIN: u32 = 24;

pub fn pdf_from_text(head: &[u8]) -> Vec<u8> {
    let text = String::from_utf8_lossy(head);
    let mut content = format!(
        "BT /F1 {FONT_SIZE} Tf {LEADING} TL {MARGIN} {} Td\n",
        PAGE_HEIGHT - MARGIN
    );
    for line in wrapped(&text).take(MAX_LINES) {
        let _ = writeln!(content, "({}) Tj T*", escaped(&line));
    }
    content.push_str("ET\n");

    assemble(&content)
}

fn wrapped(text: &str) -> impl Iterator<Item = String> + '_ {
    text.lines().flat_map(|line| {
        let cleaned: Vec<char> = line.replace('\t', "    ").chars().collect();
        if cleaned.is_empty() {
            return vec![String::new()];
        }
        cleaned
            .chunks(LINE_WIDTH)
            .map(|chunk| chunk.iter().collect())
            .collect()
    })
}

fn escaped(line: &str) -> String {
    let mut out = String::with_capacity(line.len());
    for character in line.chars() {
        match character {
            '(' | ')' | '\\' => {
                out.push('\\');
                out.push(character);
            }
            ' '..='~' => out.push(character),
            '\u{a0}'..='\u{ff}' => {
                let _ = write!(out, "\\{:03o}", u32::from(character));
            }
            _ => out.push('?'),
        }
    }
    out
}

fn assemble(content: &str) -> Vec<u8> {
    let objects = [
        "<< /Type /Catalog /Pages 2 0 R >>".to_owned(),
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>".to_owned(),
        format!(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>"
        ),
        "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>"
            .to_owned(),
        format!(
            "<< /Length {} >>\nstream\n{content}endstream",
            content.len()
        ),
    ];
    let mut pdf = b"%PDF-1.4\n".to_vec();
    let mut offsets = Vec::new();
    for (index, object) in objects.iter().enumerate() {
        offsets.push(pdf.len());
        pdf.extend_from_slice(format!("{} 0 obj\n{object}\nendobj\n", index + 1).as_bytes());
    }
    let table = pdf.len();
    pdf.extend_from_slice(
        format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1).as_bytes(),
    );
    for offset in offsets {
        pdf.extend_from_slice(format!("{offset:010} 00000 n \n").as_bytes());
    }
    pdf.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{table}\n%%EOF\n",
            objects.len() + 1
        )
        .as_bytes(),
    );

    pdf
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_with_special_characters_becomes_a_well_formed_pdf() {
        let pdf =
            pdf_from_text("Hello (world) \\ caf\u{e9} \u{4e2d}\ttab\n\nsecond line".as_bytes());
        let text = String::from_utf8_lossy(&pdf);

        assert!(text.starts_with("%PDF-1.4"));
        assert!(text.contains("(Hello \\(world\\) \\\\ caf\\351 ?"));
        assert!(text.contains("startxref"));
    }

    #[test]
    fn long_lines_wrap_and_the_page_is_capped() {
        let source = "x".repeat(LINE_WIDTH * 3) + &"\nline".repeat(200);

        assert!(wrapped(&source).count() > MAX_LINES);
        assert_eq!(wrapped(&"x".repeat(LINE_WIDTH + 1)).count(), 2);
    }
}
