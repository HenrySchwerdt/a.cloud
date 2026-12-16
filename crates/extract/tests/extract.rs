#![expect(clippy::expect_used)]

use std::io::Write;
use std::path::PathBuf;

use acloud_extract::{ExtractError, Kind, extract_with};
use zip::write::SimpleFileOptions;

const EXTRACTOR: &str = env!("CARGO_BIN_EXE_acloud-extract");

fn sample(name: &str, bytes: &[u8]) -> (tempfile::TempDir, PathBuf) {
    let directory = tempfile::tempdir().expect("directory");
    let path = directory.path().join(name);
    std::fs::write(&path, bytes).expect("sample");
    (directory, path)
}

fn package(parts: &[(&str, &str)]) -> Vec<u8> {
    let mut writer = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for (name, body) in parts {
        writer
            .start_file(*name, SimpleFileOptions::default())
            .expect("part");
        writer.write_all(body.as_bytes()).expect("body");
    }
    writer.finish().expect("finish").into_inner()
}

async fn run(kind: Kind, name: &str, bytes: &[u8]) -> Result<String, ExtractError> {
    let (_keep, path) = sample(name, bytes);
    extract_with(std::path::Path::new(EXTRACTOR), kind, &path).await
}

fn pdf(text: &str) -> Vec<u8> {
    let content = format!("BT /F1 18 Tf 72 700 Td ({text}) Tj ET");
    let objects = [
        "<< /Type /Catalog /Pages 2 0 R >>".to_owned(),
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>".to_owned(),
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>".to_owned(),
        format!("<< /Length {} >>\nstream\n{content}\nendstream", content.len()),
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>".to_owned(),
    ];
    let mut out = b"%PDF-1.4\n".to_vec();
    let mut offsets = Vec::new();
    for (index, object) in objects.iter().enumerate() {
        offsets.push(out.len());
        out.extend_from_slice(format!("{} 0 obj\n{object}\nendobj\n", index + 1).as_bytes());
    }
    let xref = out.len();
    out.extend_from_slice(
        format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1).as_bytes(),
    );
    for offset in offsets {
        out.extend_from_slice(format!("{offset:010} 00000 n \n").as_bytes());
    }
    out.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n",
            objects.len() + 1
        )
        .as_bytes(),
    );
    out
}

#[tokio::test]
async fn docx_text_comes_out_paragraph_by_paragraph() {
    let bytes = package(&[(
        "word/document.xml",
        "<w:document xmlns:w=\"w\"><w:body><w:p><w:r><w:t>Rechnung &amp; Angebot</w:t></w:r></w:p><w:p><w:r><w:t>Zweiter Absatz</w:t></w:r></w:p></w:body></w:document>",
    )]);
    let text = run(Kind::Docx, "a.docx", &bytes).await.expect("text");
    assert_eq!(text, "Rechnung & Angebot\nZweiter Absatz\n");
}

#[tokio::test]
async fn xlsx_gives_sheet_names_and_cell_strings() {
    let bytes = package(&[
        (
            "xl/workbook.xml",
            "<workbook><sheets><sheet name=\"Umsatz\" sheetId=\"1\"/></sheets></workbook>",
        ),
        (
            "xl/sharedStrings.xml",
            "<sst><si><t>Kunde</t></si><si><t>Müller GmbH</t></si></sst>",
        ),
        (
            "xl/worksheets/sheet1.xml",
            "<worksheet><sheetData><row><c t=\"inlineStr\"><is><t>inline</t></is></c></row></sheetData></worksheet>",
        ),
    ]);
    let text = run(Kind::Xlsx, "a.xlsx", &bytes).await.expect("text");
    for needle in ["Umsatz", "Kunde", "Müller GmbH", "inline"] {
        assert!(text.contains(needle), "{needle} in {text}");
    }
}

#[tokio::test]
async fn pptx_gives_slides_in_order_and_speaker_notes() {
    let slide = |text: &str| {
        format!(
            "<p:sld xmlns:p=\"p\" xmlns:a=\"a\"><a:p><a:r><a:t>{text}</a:t></a:r></a:p></p:sld>"
        )
    };
    let bytes = package(&[
        ("ppt/slides/slide10.xml", &slide("zehn")),
        ("ppt/slides/slide2.xml", &slide("zwei")),
        ("ppt/notesSlides/notesSlide2.xml", &slide("Notiz")),
    ]);
    let text = run(Kind::Pptx, "a.pptx", &bytes).await.expect("text");
    assert!(text.find("zwei").expect("two") < text.find("zehn").expect("ten"));
    assert!(text.contains("Notiz"));
}

#[tokio::test]
async fn pdf_text_is_extracted() {
    let text = run(Kind::Pdf, "a.pdf", &pdf("Quarterly invoice 4711"))
        .await
        .expect("text");
    assert!(text.contains("Quarterly invoice 4711"), "{text:?}");
}

#[tokio::test]
async fn damaged_and_hostile_files_fail_cleanly() {
    assert!(run(Kind::Pdf, "x.pdf", b"%PDF-1.4 garbage").await.is_err());
    assert!(run(Kind::Docx, "x.docx", b"not a zip").await.is_err());
    let bomb = package(&[(
        "word/document.xml",
        &"<w:p><w:t>a</w:t></w:p>".repeat(400_000),
    )]);
    let text = run(Kind::Docx, "bomb.docx", &bomb).await.expect("capped");
    assert!(text.len() <= acloud_extract::MAX_TEXT_BYTES);
    let doctype = package(&[(
        "word/document.xml",
        "<!DOCTYPE x [<!ENTITY e SYSTEM \"file:///etc/passwd\">]><w:p><w:t>&e;</w:t></w:p>",
    )]);
    let text = run(Kind::Docx, "x.docx", &doctype)
        .await
        .unwrap_or_default();
    assert!(!text.contains("root:"));
}

#[test]
fn kinds_are_recognised_by_mime_or_extension() {
    assert_eq!(Kind::of("a.PDF", ""), Some(Kind::Pdf));
    assert_eq!(
        Kind::of(
            "a",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        ),
        Some(Kind::Xlsx)
    );
    assert_eq!(Kind::of("a.txt", "text/plain"), None);
}
