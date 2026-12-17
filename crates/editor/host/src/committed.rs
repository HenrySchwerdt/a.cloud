use crate::EditorError;
use crate::anchor::{Anchor, Applied, map_pos, through_concurrent};
use crate::diff::{Hint, blocks_edit};
use crate::document::DocumentEditor;
use crate::host::{CommittedOp, Outcome};
use serde_json::Value;
use wordcraft_engine::Selection;

const AT: &str = "@at";

impl DocumentEditor {
    pub fn outline(&self) -> Vec<String> {
        self.session
            .doc
            .body
            .iter()
            .map(|block| match &**block {
                wordcraft_engine::doc::Block::Para(p) => p.text.clone(),
                wordcraft_engine::doc::Block::Table(t) => format!("<table {} rows>", t.rows.len()),
            })
            .collect()
    }

    pub fn text_at(&self, path: &[u32]) -> Option<String> {
        let pos = wordcraft_engine::doc::Pos::new(
            wordcraft_engine::doc::StoryRef::Body,
            wordcraft_engine::doc::Path(path.to_vec()),
            0,
        );
        self.session.doc.para_at(&pos).map(|p| p.text.clone())
    }

    pub(crate) fn anchor_params(&self, params: Value) -> Value {
        let sel = &self.session.sel;
        let anchor = Anchor {
            anchor: sel.anchor.clone(),
            focus: sel.focus.clone(),
        };
        let mut object = match params {
            Value::Object(object) => object,
            _ => serde_json::Map::new(),
        };
        if let Ok(at) = serde_json::to_value(anchor) {
            object.insert(AT.to_string(), at);
        }
        Value::Object(object)
    }

    pub(crate) fn apply_committed_op(&mut self, op: &CommittedOp) -> Result<Outcome, EditorError> {
        let mut params = op.params.clone();
        let at = params
            .as_object_mut()
            .and_then(|object| object.remove(AT))
            .and_then(|value| serde_json::from_value::<Anchor>(value).ok());
        let local = self.session.sel.clone();
        if let Some(at) = at {
            let mapped = through_concurrent(
                at,
                &self.applied,
                op.base_seq,
                &op.author,
                &self.session.doc,
            );
            self.session.sel = Selection {
                anchor: mapped.anchor,
                focus: mapped.focus,
            };
        }
        let before = self.session.doc.body.clone();
        let hint_path = self.session.sel.focus.path.0.clone();
        let kept = std::mem::replace(&mut self.session.prefs.autocorrect.enabled, false);
        let outcome = self.run_tracked(&op.command, params, false);
        self.session.prefs.autocorrect.enabled = kept;
        let hint = Hint {
            path: hint_path,
            after: ends_after(&op.command),
        };
        let edit = blocks_edit(&before, &self.session.doc.body, &[], &hint);
        self.applied.push(Applied {
            seq: op.seq,
            author: op.author.clone(),
            edit: edit.clone(),
        });
        if self.me.as_deref().is_some_and(|me| me != op.author) {
            let doc = &self.session.doc;
            self.session.sel = Selection {
                anchor: doc.clamp(&map_pos(&local.anchor, &edit)),
                focus: doc.clamp(&map_pos(&local.focus, &edit)),
            };
        }
        outcome
    }
}

fn ends_after(command: &str) -> bool {
    ["Below", "Right", "After", "newParagraph"]
        .iter()
        .any(|suffix| command.ends_with(suffix))
}
