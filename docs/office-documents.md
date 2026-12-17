# Documents editor: status

Everything below is saved into the DOCX and covered by a round-trip test (see `docs/feature-map.toml`, ids `office.docs-*`).

## Done

- Headers and footers: edited on the page (Insert, Header / Footer, or double-click a band), different first page, remove, page numbers as the `field` node (`PAGE`, `NUMPAGES`). Bands show the right number on every page. Default and first-page variants.
- Page breaks, images (upload, resize handles, inline / left / right / break wrapping), tables (size picker, merge and split, column resize, add and delete rows and columns, header row), lists, links, styles: existed before and still work.
- Comments: side panel with add, reply, resolve and reopen, delete; author is the signed-in user. Stored in `word/comments.xml` and `word/commentsExtended.xml` (threads and done flag, readable by Word). Anchors of existing comments stay as they are in the file; new ones are `commentAnchor` nodes.
- Find and replace with match case, whole word, replace one and all. Word count dialog. Outline panel with click to jump.
- Read-only (viewer, view mode): comments can be read, headers and footers cannot be edited, nothing can be added. On the phone the editor is read-only and the comment panel takes the full width.
- Shortcuts follow Google Docs (`office/commands/definitions.ts`), including Ctrl+Alt+M for a comment.

## Since the first pass

- Comment cards sit beside their anchor line on wide screens (stacked when they collide, following the scroll) and form a plain list on the phone.
- Existing comments can be edited by their author; clicking highlighted text opens its thread; comment changes (add, reply, edit, resolve, delete) are part of the undo stack (the list lives in a `doc` attribute of the editor state).
- Headers and footers push the body down (body starts below the tallest header or footer plus 8 pt); the first-page and the odd/even variants can be edited (checkboxes in the band toolbar).
- Images: wrapping in line, left, right and break from the image bar. Page breaks are saved as page-break paragraphs and read back as page-break blocks (a web-created break used to fail the save).
- Table bar and image bar move below the object when there is no room above it; merge and split follow the cell selection (the bar read stale state before).

## Not done

- Comment text is plain text; formatting inside a comment written by Word is kept until the comment is edited here.
- Comments in the DOCX have no `w15:commentsIds` / extensible part; Word recreates them.
- Header and footer content of several sections: only the last section is read and written.
- Text boxes, footnotes and endnotes stay as placeholders; images with wrapping other than inline, left, right and break stay opaque.
