use std::error::Error;

use acloud_office::{read_rich, write_rich};
use serde_json::json;

#[test]
fn round_trips_rich_document() -> Result<(), Box<dyn Error>> {
    let document = json!({
        "type": "doc",
        "content": [
            {
                "type": "heading",
                "attrs": {"level": 2, "textAlign": "center"},
                "content": [{
                    "type": "text",
                    "text": "Grüß & <世界>",
                    "marks": [
                        {"type": "bold"},
                        {"type": "italic"},
                        {"type": "underline"},
                        {"type": "strike"},
                        {"type": "textStyle", "attrs": {
                            "color": "#12ab34",
                            "fontFamily": "A & B",
                            "fontSize": "16pt"
                        }}
                    ]
                }, {"type": "hardBreak"}, {"type": "text", "text": "After"}]
            },
            {
                "type": "paragraph",
                "attrs": {"textAlign": "justify"},
                "content": [{"type": "text", "text": "  tabs\tand \"quotes\"  "}]
            },
            {"type": "paragraph", "content": []}
        ]
    });
    let imported = read_rich(&write_rich(&document)?)?;
    let mut expected = document;
    expected["content"][0]["content"][2]["marks"] = json!([
        {"type": "bold"},
        {"type": "textStyle", "attrs": {"fontSize": "16pt"}}
    ]);
    assert_eq!(imported, expected);
    assert_eq!(read_rich(&write_rich(&imported)?)?, imported);
    Ok(())
}
