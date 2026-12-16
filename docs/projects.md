# Projects

Project and issue tracking in the suite: projects with a key, issues numbered `WEB-123`, workflows, boards, sprints, a query language, reports and a roadmap.

## Layers

| Layer | Where |
| --- | --- |
| Domain, SQL, query language | `crates/core/src/projects/` |
| JSON types | `crates/api/src/projects*.rs`, routes in `crates/api/routes.toml` |
| Handlers, policy, ticks | `server/src/http/handlers/project*.rs`, `server/src/policies/`, `server/src/console/reminders.rs` |
| Interface | `server/resources/js/features/projects/`, pages in `pages/projects/` |
| Rich text | `server/resources/js/features/richtext/` on the Docs engine in compact mode |

## Rules that hold everywhere

- Every core function takes the acting user and filters by `project_role(user, project)`. A project the person cannot see answers 404 in pages, search, links, mentions, boards and reports.
- Roles are viewer, member and administrator, for people and for groups. Viewers cannot edit. The HTTP layer checks the role again through `ProjectPolicy`.
- Issue keys come from `UPDATE projects SET issue_counter = issue_counter + 1`, so they stay unique under concurrency.
- Rank is a base-62 string between two neighbours, computed with the project row locked.
- Descriptions and comments are ProseMirror documents (`DocNode`), stored as `jsonb` with a plain-text column for search and mentions.
- The query language has a hand-written lexer and parser. The compiler only emits `push_bind` parameters. Limits: 2000 characters, 300 tokens, depth 16, 100 values per list, 4 sort fields, 200 results per page.

## Framework features in use

Policies and `authorize` (project permissions at the HTTP layer), ticks (`project-reminders` sends due-date notices through `remind_due`), query structs, Inertia pages and partial reloads.

Not used, with the reason:

- Events and listeners: history, watchers and notices are written in the same transaction as the change. An event after the commit would lose that atomicity.
- Queues: bulk edits are capped and run inline. A queue needs its own driver tables and a worker, which is planned with automation.
- Validation requests and rate limiting on the JSON bodies: the bodies are read with serde because `Valid<T>` trims and nulls strings, which would damage rich text and the null-versus-absent patches. Core validates and tests assert the 422 codes. The route middleware still applies the general limits.

## Status

Done and proven by a test: see the `projects.*` entries of `docs/feature-map.toml`. Planned: dashboards, issues on the start page, issues in the global search, groups as members from the settings, automation rules with a queue, CSV import and export.
