use crate::model::DocNode;

pub fn document_ids(root: &DocNode) -> Vec<(String, String)> {
    let mut out = Vec::new();
    collect(root, &mut out);
    out
}

fn collect(node: &DocNode, out: &mut Vec<(String, String)>) {
    if let Some(id) = node
        .attrs
        .as_ref()
        .and_then(|a| a.get("id"))
        .and_then(|v| v.as_str())
    {
        out.push((node.kind.clone(), id.to_owned()));
    }
    for child in node.content.iter().flatten() {
        collect(child, out);
    }
}
