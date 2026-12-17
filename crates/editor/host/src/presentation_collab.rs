use crate::EditorError;
use crate::host::{CommittedOp, Outcome};
use crate::presentation::PresentationEditor;
use deckcraft_engine::Selection;
use serde_json::{Map, Value, json};

const AT: &str = "@at";

const HIDDEN: &[&str] = &[
    "show.fromStart",
    "show.fromCurrent",
    "show.setup",
    "show.customShow",
];

const EXCLUSIVE_IDS: &[&str] = &[
    "slide.delete",
    "slide.move",
    "slide.layout",
    "slide.reset",
    "slide.fromOutline",
    "slide.reuse",
];
const EXCLUSIVE_PREFIXES: &[&str] = &["master.", "section.", "design.", "document.", "handout."];

pub(crate) fn hidden(id: &str) -> bool {
    HIDDEN.contains(&id)
}

pub(crate) fn class_of(id: &str, undoable: bool) -> &'static str {
    if !undoable || id == "edit.undo" || id == "edit.redo" {
        "local"
    } else if EXCLUSIVE_IDS.contains(&id) || EXCLUSIVE_PREFIXES.iter().any(|p| id.starts_with(p)) {
        "exclusive"
    } else {
        "anchored"
    }
}

fn id_list(selection: &[impl ToString]) -> Vec<String> {
    selection.iter().map(ToString::to_string).collect()
}

impl PresentationEditor {
    pub(crate) fn anchor_params(&self, params: Value) -> Value {
        let Value::Object(mut fields) = params else {
            return params;
        };
        let Some(state) = self.session.active() else {
            return Value::Object(fields);
        };
        let selection = &state.selection;
        let slide = state
            .doc
            .slides
            .get(selection.slide)
            .map(|s| s.id.to_string());
        fields.insert(
            AT.into(),
            json!({
                "slide": slide,
                "slides": id_list(&selection.slides),
                "shapes": id_list(&selection.shapes),
            }),
        );
        Value::Object(fields)
    }

    pub(crate) fn apply_committed_op(&mut self, op: &CommittedOp) -> Result<Outcome, EditorError> {
        let mut fields = match &op.params {
            Value::Object(f) => f.clone(),
            _ => Map::new(),
        };
        let at = fields.remove(AT);
        if let Some(at) = &at
            && !self.place(at)
        {
            return self.run_checked("slide.go", json!({"index": self.selection().slide}));
        }
        match self.run_checked(&op.command, Value::Object(fields)) {
            Err(EditorError::Command(_)) => {
                let kept = self.selection().slide;
                self.run_checked("slide.go", json!({"index": kept}))
            }
            other => other,
        }
    }

    fn place(&mut self, at: &Value) -> bool {
        let Some(state) = self.session.active_mut() else {
            return false;
        };
        let wanted = at["slide"].as_str();
        let index =
            wanted.and_then(|id| state.doc.slides.iter().position(|s| s.id.to_string() == id));
        let Some(index) = index.or_else(|| wanted.is_none().then_some(state.selection.slide))
        else {
            return false;
        };
        let Some(slide) = state.doc.slides.get(index).cloned() else {
            return false;
        };
        let known = |wanted: &Value, all: &mut dyn Iterator<Item = String>| -> Vec<String> {
            let ids: Vec<&str> = wanted
                .as_array()
                .into_iter()
                .flatten()
                .filter_map(Value::as_str)
                .collect();
            all.filter(|id| ids.contains(&id.as_str())).collect()
        };
        let shapes = known(
            &at["shapes"],
            &mut slide.shapes.iter().map(|s| s.id.to_string()),
        );
        let slides = known(
            &at["slides"],
            &mut state.doc.slides.iter().map(|s| s.id.to_string()),
        );
        let mut selection: Selection = state.selection.clone();
        selection.slide = index;
        selection.slides = state
            .doc
            .slides
            .iter()
            .filter(|s| slides.contains(&s.id.to_string()))
            .map(|s| s.id)
            .collect();
        selection.shapes = slide
            .shapes
            .iter()
            .filter(|s| shapes.contains(&s.id.to_string()))
            .map(|s| s.id)
            .collect();
        selection.text = None;
        selection.cells = None;
        state.selection = selection;
        true
    }
}
