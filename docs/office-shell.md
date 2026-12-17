# Office shell

The shell is `server/resources/js/features/office/shell`: header, menu bar, toolbar, dialogs shared by the document and spreadsheet editors. Commands live in `features/office/commands`.

## Content security policy

Office pages and every other page send `style-src 'self' 'nonce-…'` with `style-src-attr 'unsafe-inline'` (React `style` props). Two libraries inject `<style>` elements and need the page nonce:

- Radix `react-remove-scroll-bar` (every modal dialog locks scrolling). It reads `__webpack_nonce__`, which `ui/hooks/csp.ts` now sets from the `csp-nonce` meta tag. This was the repeated "Applying inline style violates style-src" error on every dialog.
- sonner (toasts) writes its stylesheet when the module loads and has no nonce option. `scripts/sonnerNonce.ts` is a Vite plugin that adds the nonce to that one line and fails the build if sonner changes the line.

Tests: `ui/hooks/csp.test.ts`, `ui/hooks/sonnerNonce.test.ts`, `e2e/office-shell.spec.ts` (fails on any CSP console error while opening dialogs).

## Keyboard

- Ctrl+/ and Help, Keyboard shortcuts open `ShortcutsDialog`. It lists the bound commands that have a shortcut, grouped into general and per editor, with the platform's modifier names.
- F10, or Alt pressed and released alone, focuses the menu bar. Arrow keys move, Down opens a menu, Escape returns to the editing surface.
- Toolbar and menu bar are roving: one tab stop each (the first enabled item), arrows, Home and End.

## Print

Ctrl+P and File, Print call `window.print()` from the shared handlers. The shell hides header, menu bar, toolbar and collapse button under `@media print`. Documents print their pages (checked with `page.pdf` on the real server: one A4 page of text, no chrome). Spreadsheets are drawn on a canvas inside a scroller with a spacer the size of the whole sheet, so `window.print()` produces the visible canvas plus many blank pages. That needs a print renderer in `features/office/sheets` (not the shell): hide the spacer under `print:` and paint the used range. Open.

## Version history

`VersionsDialog` loads the versions itself and shows loading, error with retry, empty and list states. Restore asks for confirmation (the current state stays in the history), then closes and reloads the editor. Sharing keeps using `features/share`.

## Phone

At 390 px the header and toolbar use 12 px gutters, history and comments leave the header, the toolbar collapses into the More menu, and editors open in view mode (the mode switch still allows editing).

## Presence

There is no presence or awareness on the server: no cursor or participant protocol exists in `crates` or `server/src`. Collaborative cursors and "who is here" are therefore not built. Concurrent saves are handled by the conflict dialog (copy, reload, keep).

## Open

- Sheets print (see above).
- Alt alone also triggers the browser menu on some Windows browsers; F10 is the reliable key there.
- Dev server (`vite dev`) does not apply the sonner nonce plugin to pre-bundled dependencies; production builds do.
