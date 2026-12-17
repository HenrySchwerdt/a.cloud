use crate::{Error, Result};

const FOLD_AT: usize = 75;
const MAX_DEPTH: usize = 6;
const MAX_LINES: usize = 20_000;
const MAX_FEED_LINES: usize = 400_000;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Prop {
    pub name: String,
    pub params: Vec<(String, String)>,
    pub value: String,
    source: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Item {
    Prop(Prop),
    Node(Node),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Node {
    pub name: String,
    pub items: Vec<Item>,
}

fn invalid(reason: &str) -> Error {
    Error::invalid("calendar-data", reason)
}

fn unfold(text: &str) -> Vec<(String, String)> {
    let mut lines: Vec<(String, String)> = Vec::new();
    for physical in text.split('\n') {
        let physical = physical.strip_suffix('\r').unwrap_or(physical);
        if physical.is_empty() {
            continue;
        }
        let continues = physical.starts_with(' ') || physical.starts_with('\t');
        match lines.last_mut() {
            Some((logical, source)) if continues => {
                logical.push_str(&physical[1..]);
                source.push_str("\r\n");
                source.push_str(physical);
            }
            _ => lines.push((physical.to_owned(), physical.to_owned())),
        }
    }
    lines
}

fn split_unquoted(text: &str, separator: char) -> Vec<&str> {
    let mut parts = Vec::new();
    let (mut start, mut quoted) = (0, false);
    for (index, character) in text.char_indices() {
        if character == '"' {
            quoted = !quoted;
        } else if character == separator && !quoted {
            parts.push(&text[start..index]);
            start = index + 1;
        }
    }
    parts.push(&text[start..]);
    parts
}

fn colon_index(line: &str) -> Option<usize> {
    let mut quoted = false;
    for (index, character) in line.char_indices() {
        match character {
            '"' => quoted = !quoted,
            ':' if !quoted => return Some(index),
            _ => {}
        }
    }
    None
}

impl Prop {
    pub fn new(name: &str, params: &[(&str, &str)], value: &str) -> Self {
        Self {
            name: name.to_ascii_uppercase(),
            params: params
                .iter()
                .map(|(key, val)| (key.to_ascii_uppercase(), (*val).to_owned()))
                .collect(),
            value: value.to_owned(),
            source: None,
        }
    }

    fn parse(logical: &str, source: String) -> Result<Self> {
        let colon = colon_index(logical).ok_or_else(|| invalid("a line has no colon"))?;
        let mut head = split_unquoted(&logical[..colon], ';').into_iter();
        let name = head.next().unwrap_or_default().to_ascii_uppercase();
        if name.is_empty() {
            return Err(invalid("a line has no name"));
        }
        let params = head
            .map(|part| match part.split_once('=') {
                Some((key, value)) => (key.to_ascii_uppercase(), value.to_owned()),
                None => (part.to_ascii_uppercase(), String::new()),
            })
            .collect();
        Ok(Self {
            name,
            params,
            value: logical[colon + 1..].to_owned(),
            source: Some(source),
        })
    }

    pub fn param(&self, key: &str) -> Option<&str> {
        self.params
            .iter()
            .find(|(name, _)| name == key)
            .map(|(_, value)| value.trim_matches('"'))
    }

    pub fn with_param(mut self, key: &str, value: &str) -> Self {
        self.source = None;
        let key = key.to_ascii_uppercase();
        match self.params.iter_mut().find(|(name, _)| *name == key) {
            Some(existing) => existing.1 = value.to_owned(),
            None => self.params.push((key, value.to_owned())),
        }
        self
    }

    pub fn without_param(mut self, key: &str) -> Self {
        self.source = None;
        self.params.retain(|(name, _)| name != key);
        self
    }

    pub fn with_value(mut self, value: &str) -> Self {
        self.source = None;
        value.clone_into(&mut self.value);
        self
    }

    fn render(&self) -> String {
        if let Some(source) = &self.source {
            return source.clone();
        }
        let mut line = self.name.clone();
        for (key, value) in &self.params {
            line.push(';');
            line.push_str(key);
            if !value.is_empty() {
                line.push('=');
                line.push_str(value);
            }
        }
        line.push(':');
        line.push_str(&self.value);
        fold(&line)
    }
}

fn fold(line: &str) -> String {
    let mut out = String::with_capacity(line.len() + 8);
    let mut width = 0;
    for character in line.chars() {
        let size = character.len_utf8();
        if width + size > FOLD_AT {
            out.push_str("\r\n ");
            width = 1;
        }
        out.push(character);
        width += size;
    }
    out
}

pub fn unescape(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    let mut characters = value.chars();
    while let Some(character) = characters.next() {
        if character != '\\' {
            out.push(character);
            continue;
        }
        match characters.next() {
            Some('n' | 'N') => out.push('\n'),
            Some(other) => out.push(other),
            None => out.push('\\'),
        }
    }
    out
}

pub fn escape(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for character in value.chars() {
        match character {
            '\\' => out.push_str("\\\\"),
            ';' => out.push_str(r"\;"),
            ',' => out.push_str("\\,"),
            '\n' => out.push_str("\\n"),
            '\r' => {}
            other => out.push(other),
        }
    }
    out
}

pub fn parse(text: &str) -> Result<Node> {
    parse_root(text, "VCALENDAR")
}

pub fn parse_feed(text: &str) -> Result<Node> {
    parse_limited(text, "VCALENDAR", MAX_FEED_LINES)
}

pub fn parse_root(text: &str, root_name: &str) -> Result<Node> {
    parse_limited(text, root_name, MAX_LINES)
}

fn parse_limited(text: &str, root_name: &str, max_lines: usize) -> Result<Node> {
    let lines = unfold(text);
    if lines.len() > max_lines {
        return Err(invalid("too many lines"));
    }
    let mut stack: Vec<Node> = Vec::new();
    let mut root: Option<Node> = None;
    for (logical, source) in lines {
        let prop = Prop::parse(&logical, source)?;
        match prop.name.as_str() {
            "BEGIN" => {
                if stack.len() >= MAX_DEPTH || root.is_some() {
                    return Err(invalid("components are nested too deeply"));
                }
                stack.push(Node {
                    name: prop.value.to_ascii_uppercase(),
                    items: Vec::new(),
                });
            }
            "END" => {
                let done = stack.pop().ok_or_else(|| invalid("END without BEGIN"))?;
                if done.name != prop.value.to_ascii_uppercase() {
                    return Err(invalid("mismatched END"));
                }
                match stack.last_mut() {
                    Some(parent) => parent.items.push(Item::Node(done)),
                    None => root = Some(done),
                }
            }
            _ => stack
                .last_mut()
                .ok_or_else(|| invalid("a property outside of a component"))?
                .items
                .push(Item::Prop(prop)),
        }
    }
    match (root, stack.is_empty()) {
        (Some(node), true) if node.name == root_name => Ok(node),
        _ => Err(invalid("not a complete object")),
    }
}

impl Node {
    pub fn new(name: &str) -> Self {
        Self {
            name: name.to_owned(),
            items: Vec::new(),
        }
    }

    pub fn props(&self) -> impl Iterator<Item = &Prop> {
        self.items.iter().filter_map(|item| match item {
            Item::Prop(prop) => Some(prop),
            Item::Node(_) => None,
        })
    }

    pub fn nodes(&self) -> impl Iterator<Item = &Node> {
        self.items.iter().filter_map(|item| match item {
            Item::Node(node) => Some(node),
            Item::Prop(_) => None,
        })
    }

    pub fn get(&self, name: &str) -> Option<&Prop> {
        self.props().find(|prop| prop.name == name)
    }

    pub fn all<'a>(&'a self, name: &'a str) -> impl Iterator<Item = &'a Prop> {
        self.props().filter(move |prop| prop.name == name)
    }

    pub fn text(&self, name: &str) -> Option<String> {
        self.get(name).map(|prop| unescape(&prop.value))
    }

    pub fn remove(&mut self, name: &str) {
        self.items
            .retain(|item| !matches!(item, Item::Prop(prop) if prop.name == name));
    }

    pub fn replace(&mut self, prop: Prop) {
        let position = self
            .items
            .iter()
            .position(|item| matches!(item, Item::Prop(found) if found.name == prop.name));
        self.items
            .retain(|item| !matches!(item, Item::Prop(found) if found.name == prop.name));
        match position {
            Some(index) => self
                .items
                .insert(index.min(self.items.len()), Item::Prop(prop)),
            None => self.items.push(Item::Prop(prop)),
        }
    }

    pub fn push(&mut self, prop: Prop) {
        self.items.push(Item::Prop(prop));
    }

    pub fn map_props(&mut self, mut change: impl FnMut(&Prop) -> Option<Prop>) {
        for item in &mut self.items {
            if let Item::Prop(prop) = item
                && let Some(replacement) = change(prop)
            {
                *prop = replacement;
            }
        }
    }

    pub fn retain_props(&mut self, mut keep: impl FnMut(&Prop) -> bool) {
        self.items.retain(|item| match item {
            Item::Prop(prop) => keep(prop),
            Item::Node(_) => true,
        });
    }

    pub fn nodes_mut(&mut self) -> impl Iterator<Item = &mut Node> {
        self.items.iter_mut().filter_map(|item| match item {
            Item::Node(node) => Some(node),
            Item::Prop(_) => None,
        })
    }

    fn write(&self, out: &mut String) {
        out.push_str("BEGIN:");
        out.push_str(&self.name);
        out.push_str("\r\n");
        for item in &self.items {
            match item {
                Item::Prop(prop) => {
                    out.push_str(&prop.render());
                    out.push_str("\r\n");
                }
                Item::Node(node) => node.write(out),
            }
        }
        out.push_str("END:");
        out.push_str(&self.name);
        out.push_str("\r\n");
    }

    pub fn render(&self) -> String {
        let mut out = String::new();
        self.write(&mut out);
        out
    }
}
