#![expect(clippy::expect_used, clippy::panic)]

use std::fs;
use std::path::Path;

use acloud_office::{
    Limits, OfficeKind, OfficeModel, Package, PresentationModel, SlideRun, open, save,
};

fn pick(name: &str) -> (Vec<u8>, PresentationModel) {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/corpus/pptx")
        .join(name);
    let bytes = fs::read(path).expect("read");
    let model = deck(&bytes);
    (bytes, model)
}

fn deck(bytes: &[u8]) -> PresentationModel {
    match open(OfficeKind::Presentation, bytes.to_vec(), &Limits::STANDARD)
        .expect("open")
        .model
    {
        OfficeModel::Presentation(deck) => deck,
        _ => panic!("kind"),
    }
}

fn store(bytes: &[u8], model: PresentationModel) -> Vec<u8> {
    save(
        OfficeKind::Presentation,
        bytes.to_vec(),
        &OfficeModel::Presentation(model),
        &Limits::STANDARD,
    )
    .expect("save")
}

fn names(bytes: &[u8]) -> Vec<String> {
    Package::open(bytes.to_vec(), Limits::STANDARD)
        .expect("package")
        .names()
}

fn plain(text: &str) -> acloud_office::TextBody {
    serde_json::from_value(
        serde_json::json!({"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": text}]}]}),
    )
    .expect("body")
}

fn body_text(body: &acloud_office::TextBody) -> String {
    body.paragraphs
        .iter()
        .flat_map(|p| &p.runs)
        .filter_map(|run| match run {
            SlideRun::Text { text, .. } => Some(text.as_str()),
            _ => None,
        })
        .collect()
}

#[test]
fn notes_on_a_deck_without_a_notes_master_create_the_master_and_theme() {
    let blank = acloud_office::blank_file(OfficeKind::Presentation).expect("blank");
    let mut model = deck(&blank);
    model.slides[0].notes = Some(plain("First notes"));
    let saved = store(&blank, model);
    let names: Vec<String> = names(&saved);
    assert!(names.contains(&"ppt/notesMasters/notesMaster1.xml".to_owned()));
    assert!(names.contains(&"ppt/theme/theme2.xml".to_owned()));
    assert_eq!(
        body_text(deck(&saved).slides[0].notes.as_ref().expect("notes")),
        "First notes"
    );
}

#[test]
fn a_presentation_with_a_modify_password_opens_read_only() {
    let (bytes, _) = pick("lo-deck.pptx");
    let mut package = Package::open(bytes, Limits::STANDARD).expect("package");
    let xml = package.read_text("ppt/presentation.xml").expect("part");
    let protected = xml.replacen(
        "</p:presentation>",
        "<p:modifyVerifier cryptProviderType=\"rsaAES\"/></p:presentation>",
        1,
    );
    package
        .set("ppt/presentation.xml", protected.into_bytes())
        .expect("set");
    let opened = open(
        OfficeKind::Presentation,
        package.write().expect("write"),
        &Limits::STANDARD,
    )
    .expect("open");
    assert_eq!(opened.read_only.as_deref(), Some("presentation_protected"));
}

#[test]
fn an_unknown_slide_layout_or_shape_reference_saves_nothing() {
    let (bytes, mut model) = pick("lo-deck.pptx");
    model.slides[0].layout_id = "nowhere".to_owned();
    let result = save(
        OfficeKind::Presentation,
        bytes.clone(),
        &OfficeModel::Presentation(model),
        &Limits::STANDARD,
    );
    assert!(result.is_err());
    let (_, mut model) = pick("lo-deck.pptx");
    model.slides[0].id = "sl999999".to_owned();
    let result = save(
        OfficeKind::Presentation,
        bytes,
        &OfficeModel::Presentation(model),
        &Limits::STANDARD,
    );
    assert!(result.is_err());
}
