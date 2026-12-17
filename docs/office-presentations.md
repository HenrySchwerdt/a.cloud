# Presentations

The slide editor lives in `server/resources/js/features/office/slides`. A presentation opens at `/office/{id}` like documents and spreadsheets and saves through the same `PUT /office/{id}` path with the whole `PresentationModel`; the PPTX writer in `crates/office/src/pptx` keeps every part it does not edit (masters, themes, media, notes masters, unknown shapes as opaque references).

## What works

- Filmstrip with thumbnails rendered from the model: select, add after the current slide, duplicate, delete, hide, drag to reorder, keyboard up and down.
- Canvas: text boxes, rectangles, rounded rectangles, ellipses, lines, arrows and images (upload or from the cloud's files, embedded in the deck). Select, shift-select, move, resize with eight handles, rotate, snap to slide and shape guides and to a grid (Alt turns snapping off), arrow keys nudge, delete, duplicate, copy, cut, paste, arrange.
- Text editing in boxes by double click or Enter: bold, italic, underline, size, colour, alignment and bullets on the selection; with no box in edit mode the same buttons act on the whole selected shape. Fill and outline colour for shapes.
- Layouts (title slide, title and content, two columns, blank) and slide background, speaker notes under the canvas.
- Undo and redo, one gesture is one step. New slide and shape ids are mapped to the ids of the saved file after each save (`idMap`).
- Present mode in full screen: arrows, space, page up and down, enter, home, end, escape, swipe, slide counter; hidden slides are skipped.
- Phone view is read-only with swipe and the speaker notes.
- Conflicts use the shared conflict dialog.

- Hyperlinks (Insert, Link; web and mail addresses only) and a font family picker act on the selected text.
- Text sizes, alignment and bullets come from the master text styles and the layout placeholders (`theme.textStyles`, `placeholder.level`). Gradient and pattern fills are drawn as their first colour.
- Tables are written when a model carries a new one, and a shape with an image or link moves to another slide with its relationships (covered by `crates/office/tests/slides_editor.rs`).
- Decks saved by the editor are opened by LibreOffice in `crates/office/tests/libreoffice_slides.rs` (skipped when `soffice` is not installed).

## Missing

- The editor has no way to insert a table or edit table cells yet: tables are displayed, and the writer can create and keep them, but there is no table UI. A table cannot change its number of rows or columns after it exists (`shape_table.rs`).
- Picture fills are shown as no fill: `Fill::Opaque` has no relationship context when read, so the image part is not resolved. Charts, SmartArt, video and audio stay opaque boxes.
- A shape that carries a chart, diagram or embedded object relationship cannot move to another slide.
- Text: no line spacing, superscript or per-level indents in the editor; they survive a save but cannot be changed.
- Shadows and effects are not drawn. Group shapes are drawn flat and cannot be edited.
- Move works on several shapes at once; resize and rotate act on one shape. No slide-sorter view.
- Transitions and animations are kept in the file and not editable or played.
- Simultaneous editing, comments and editing of slide masters are not built.
