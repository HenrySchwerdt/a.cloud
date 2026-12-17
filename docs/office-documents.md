# Documents editor: status

Everything below is saved into the DOCX and covered by a round-trip test (see `docs/feature-map.toml`, ids `office.docs-*`).

## Done

- Headers and footers: edited on the page (Insert, Header / Footer, or double-click a band), different first page, remove, page numbers as the `field` node (`PAGE`, `NUMPAGES`). Bands show the right number on every page. Default and first-page variants.
- Page breaks, images (upload, resize handles, inline / left / right / break wrapping), tables (size picker, merge and split, column resize, add and delete rows and columns, header row), lists, links, styles: existed before and still work.
- Comments: side panel with add, reply, resolve and reopen, delete; author is the signed-in user. Stored in `word/comments.xml` and `word/commentsExtended.xml` (threads and done flag, readable by Word). Anchors of existing comments stay as they are in the file; new ones are `commentAnchor` nodes.
- Find and replace with match case, whole word, replace one and all. Word count dialog. Outline panel with click to jump.
- Read-only (viewer, view mode): comments can be read, headers and footers cannot be edited, nothing can be added. On the phone the editor is read-only and the comment panel takes the full width.
- Shortcuts follow Google Docs (`office/commands/definitions.ts`), including Ctrl+Alt+M for a comment.

## Not done

- Comments are a list beside the page, not cards aligned to the anchor line; they do not follow scrolling.
- Comment text is plain text; formatting inside a comment from Word is kept until the comment is edited here (there is no edit of existing comments yet).
- Clicking highlighted text does not open its thread.
- Headers and footers: only the default and first-page variants have an editing UI (even pages are shown, not edited); header height does not push the body down, content taller than the top margin is clipped; only the last section is read and written.
- Text boxes, footnotes and endnotes stay as placeholders; images with wrapping other than inline, left, right and break stay opaque.
- Changes to comments are not part of the undo stack.
