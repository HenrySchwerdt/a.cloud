mod canon;
mod dom;
mod spans;

pub use canon::canonical;
pub use dom::{Element, Node, escape_attr, escape_text, local, parse_xml, to_xml};
pub use spans::{Container, Span, container, splice};
