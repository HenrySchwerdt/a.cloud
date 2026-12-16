# Wiki

A team knowledge base in the suite. Spaces hold page trees; pages are document-model JSON with versions, comments, labels and restrictions.

## Layout

| Part | Path |
| --- | --- |
| Domain and SQL | `crates/core/src/wiki/`, migration `0700_wiki.sql` |
| Contract | `crates/api/src/wiki.rs`, `wiki_requests.rs`, `routes.toml` |
| HTTP | `server/src/http/handlers/wiki_*.rs`, `server/src/routes/wiki.rs`, `server/src/support/wiki_views.rs` |
| Frontend | `server/resources/js/features/wiki/`, `pages/wiki/`, `layouts/WikiLayout.tsx` |
| Shared editor parts | `server/resources/js/features/richtext/` |

## Permissions

Roles rank view < comment < edit < admin. `wiki_space_role` resolves the space role from grants (user or group, public spaces give view to members). `wiki_page_role` applies page restrictions recursively down the tree: a restricted page and its descendants are reachable only by the listed grantees and space admins. Core is the single source of truth; handlers ask core and never re-derive access.

## Content

Pages store the document model as JSON. Edits go to a per-user draft (`PUT /wiki/pages/{id}/draft`, throttled); publishing creates a version and answers 412 when the base version is stale. History shows block diffs and restores. Page links are link marks to `/wiki/pages/{id}` and feed the backlinks table. Search uses a generated `tsv` column.

The editor reuses the Docs engine through `features/office/embed.ts`. Office got four generic extension points: `paginate` and `plugins` engine options, schema `extensions` in `loadDocument`, and root-relative links.

## Framework features

Used: validation (`Valid<T>` inputs), rate limiting (`Throttle` on draft and comment routes), scheduling (trash purge on the `sweep-storage` tick), Inertia, sessions, CSRF, auth.

Not used: events, listeners and notifications (notices are written by core into `identity.notices`, the in-app channel all suites share); queues (no slow work until exports exist); authorization policies (core owns the role SQL); pagination (search is capped at 50 hits, the tree loads lazily).

## Planned

Export to PDF and DOCX, the Home "Heute" card, uploaded attachments and covers, notification rendering for `wiki_*` kinds, editor keyboard shortcuts for save and publish.
