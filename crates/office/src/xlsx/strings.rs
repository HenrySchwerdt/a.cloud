use std::collections::HashMap;

use super::theme::Palette;
use crate::error::Result;
use crate::model::RichRun;
use crate::xml::{Element, container, escape_text};

#[derive(Clone, Debug, Default)]
pub struct SharedStrings {
    pub entries: Vec<SharedString>,
    pub lookup: HashMap<String, usize>,
    pub added: Vec<String>,
}

#[derive(Clone, Debug)]
pub struct SharedString {
    pub text: String,
    pub rich: Option<Vec<RichRun>>,
}

pub fn plain_text(element: &Element) -> String {
    let mut out = String::new();
    for child in element.elements() {
        match child.local_name() {
            "t" => out.push_str(&child.text()),
            "r" => {
                if let Some(t) = child.child("t") {
                    out.push_str(&t.text());
                }
            }
            _ => {}
        }
    }
    out
}

pub fn rich_runs(element: &Element, palette: &Palette) -> Option<Vec<RichRun>> {
    let runs: Vec<&Element> = element
        .elements()
        .filter(|e| e.local_name() == "r")
        .collect();
    if runs.is_empty() {
        return None;
    }
    Some(
        runs.into_iter()
            .map(|run| {
                let properties = run.child("rPr");
                let flag = |name: &str| {
                    properties
                        .and_then(|p| p.child(name))
                        .map(|e| !matches!(e.attr("val"), Some("0" | "false")))
                };
                RichRun {
                    text: run.child("t").map(Element::text).unwrap_or_default(),
                    bold: flag("b"),
                    italic: flag("i"),
                    underline: flag("u"),
                    strike: flag("strike"),
                    color: properties
                        .and_then(|p| p.child("color"))
                        .and_then(|c| palette.resolve(c)),
                    font_family: properties
                        .and_then(|p| p.child("rFont"))
                        .and_then(|f| f.attr("val"))
                        .map(str::to_owned),
                    font_size: properties
                        .and_then(|p| p.child("sz"))
                        .and_then(|s| s.attr("val"))
                        .and_then(|v| v.parse().ok()),
                }
            })
            .collect(),
    )
}

impl SharedStrings {
    pub fn read(root: &Element, palette: &Palette) -> Self {
        let mut strings = Self::default();
        for (index, item) in root
            .elements()
            .filter(|e| e.local_name() == "si")
            .enumerate()
        {
            let text = plain_text(item);
            let rich = rich_runs(item, palette);
            if rich.is_none() {
                strings.lookup.entry(text.clone()).or_insert(index);
            }
            strings.entries.push(SharedString { text, rich });
        }
        strings
    }

    pub fn index_of(&mut self, text: &str) -> usize {
        if let Some(found) = self.lookup.get(text) {
            return *found;
        }
        let index = self.entries.len();
        self.entries.push(SharedString {
            text: text.to_owned(),
            rich: None,
        });
        self.lookup.insert(text.to_owned(), index);
        let mut escaped = String::new();
        escape_text(text, &mut escaped);
        self.added
            .push(format!("<si><t xml:space=\"preserve\">{escaped}</t></si>"));
        index
    }

    pub fn patch(&self, xml: &str) -> Result<String> {
        if self.added.is_empty() {
            return Ok(xml.to_owned());
        }
        let target = container(xml, &["sst"])?;
        let start = xml[..target.content_start].rfind("<sst").unwrap_or(0);
        let tag = &xml[start..target.content_start];
        let total = self.entries.len();
        let tag = set_attr_number(
            &set_attr_number(tag, "uniqueCount", total),
            "count",
            total.max(count_of(tag)),
        );
        Ok(format!(
            "{}{}{}{}{}",
            &xml[..start],
            tag,
            &xml[target.content_start..target.content_end],
            self.added.concat(),
            &xml[target.content_end..]
        ))
    }
}

fn count_of(tag: &str) -> usize {
    tag.split("count=\"")
        .nth(1)
        .and_then(|r| r.split('"').next())
        .and_then(|v| v.parse().ok())
        .unwrap_or(0)
}

fn set_attr_number(tag: &str, name: &str, value: usize) -> String {
    let needle = format!(" {name}=\"");
    match tag.find(&needle) {
        Some(start) => {
            let from = start + needle.len();
            let end = tag[from..].find('"').map_or(from, |e| from + e);
            format!("{}{}{}", &tag[..from], value, &tag[end..])
        }
        None => tag.replacen('>', &format!(" {name}=\"{value}\">"), 1),
    }
}

impl SharedStrings {
    pub fn add_rich(&mut self, runs: &[crate::model::RichRun]) -> usize {
        let index = self.entries.len();
        let mut xml = String::from("<si>");
        let mut text = String::new();
        for run in runs {
            let mut escaped = String::new();
            escape_text(&run.text, &mut escaped);
            text.push_str(&run.text);
            xml.push_str("<r>");
            let mut properties = String::new();
            if run.bold == Some(true) {
                properties.push_str("<b/>");
            }
            if run.italic == Some(true) {
                properties.push_str("<i/>");
            }
            if run.strike == Some(true) {
                properties.push_str("<strike/>");
            }
            if run.underline == Some(true) {
                properties.push_str("<u/>");
            }
            if let Some(size) = run.font_size {
                properties.push_str(&format!("<sz val=\"{size}\"/>"));
            }
            if let Some(color) = &run.color {
                properties.push_str(&format!(
                    "<color rgb=\"FF{}\"/>",
                    color.trim_start_matches('#').to_ascii_uppercase()
                ));
            }
            if let Some(name) = &run.font_family {
                let mut name_escaped = String::new();
                crate::xml::escape_attr(name, &mut name_escaped);
                properties.push_str(&format!("<rFont val=\"{name_escaped}\"/>"));
            }
            if !properties.is_empty() {
                xml.push_str(&format!("<rPr>{properties}</rPr>"));
            }
            xml.push_str(&format!("<t xml:space=\"preserve\">{escaped}</t></r>"));
        }
        xml.push_str("</si>");
        self.entries.push(SharedString {
            text,
            rich: Some(runs.to_vec()),
        });
        self.added.push(xml);
        index
    }
}
