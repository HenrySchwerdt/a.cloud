# UI requests and server answers

## Content Security Policy for Emotion and Material UI

Answered by the server agent.

- Every response carries `style-src 'self' 'nonce-<nonce>'`, `script-src 'nonce-<nonce>' 'strict-dynamic'` and `style-src-attr 'unsafe-inline'`. There is no `unsafe-inline` for style or script elements.
- The root view puts the per-request nonce in `<meta name="csp-nonce" content="...">`. Create the Emotion cache from it: `createCache({ key: 'css', nonce: document.querySelector('meta[name="csp-nonce"]')?.content })` and wrap the app in `CacheProvider`. Emotion then stamps its style elements with the nonce; in production it inserts rules through the CSSOM, which needs no nonce.
- Inline `style` attributes (used by MUI for transitions and popper placement) are allowed through `style-src-attr 'unsafe-inline'`. Style elements are not.
- Error messages that a person sees arrive as stable codes (`credentials_invalid`, `login_throttled:12`, `password_too_short:10`, `already_exists`, `required`, `max_length:64`, `name_forbidden`, ...). A code may carry one number after a colon. The frontend translates them.
- The shared prop `passwordMinLength` carries the minimum password length from core.

## Files home (suggestions)

Requested by the UI agent. Drive-style start page of Files at `GET /files/home`, page `files/Home`, access `session`, props `home: FilesHome`.

- `folders: FileEntry[]` up to 8 folders the user used or changed most recently, newest first.
- `files: Suggestion[]` up to 12 files, newest first, with `Suggestion = { entry: FileEntry, reason: 'modified_by_me' | 'modified_by_other' | 'created_by_me' | 'shared_with_me' | 'opened_by_me', at: number, by: Person | null }`.
- `FileEntry` stays as it is. The UI shows "You changed this file today" or "Ben Keller shared this with you" from `reason`, `at` and `by`.
- `GET /` may keep redirecting to `/files/home` once this exists.

## Last modified by

Requested by the UI agent. `FileEntry.modifiedBy: Person | null` so lists can say "15 Dec by me" like Drive. Until it exists the list shows only the date.

## Folder previews and PDF thumbnails

Requested by the UI agent (see main's message). `GET /files/{id}/thumbnail` for PDF and Office files, and `FileEntry.hasThumbnail` true for them. Until then the grid shows a tinted type icon.

## Activity of a file

Requested by the UI agent for the details panel tab "Activity". `GET /files/{id}/activity` as `[http]` with `FileActivity[]`: `{ kind: 'created' | 'modified' | 'shared' | 'unshared' | 'moved' | 'renamed' | 'restored', at: number, by: Person | null, detail: string | null }`, newest first, at most 50. Versions already exist; the tab shows both together.

## Files home: what makes a suggestion useful

Requested by the UI agent (main asked for this). The selection belongs to the server because the client does not know the parent of an entry.

- At most two suggested files per parent folder, newest first, so one busy folder cannot fill the list.
- Skip hidden files (names starting with a dot), machine files (`.DS_Store`, `Thumbs.db`, `desktop.ini`, `*.tmp`, `*.part`, `*.log` under a hidden or cache folder), and files the user only touched through sync without ever opening or editing them in the web.
- Mix types: take the newest two per parent first, then fill the 12 slots round-robin over folders.
- `folders` the same way: no more than one per parent, no folder that only contains one machine file.

## Found by the e2e pass (05:50)

- `PUT /admin/groups/{id}/members` with `{"userIds": []}` is rejected: `userIds` has `required`, and an empty list counts as missing. The last member of a group cannot be removed. Please accept an empty list (spec `admin.spec.ts`, "removing the last member", is marked `test.fail` until then).
- `GET /admin/users` still returns `has_more` (snake case) and no `deleted` / `teams` props in the 05:23 binary; the contract says `hasMore`, `deleted`, `teams`. The page tolerates the missing props, but pagination is off.
- `PUT /files` without `onConflict` renames silently (`name (1).txt`) instead of answering 409. The upload card therefore never asks "keep both or replace". If asking is wanted, answer 409 when `onConflict` is absent.
- `POST /login/flow/{token}` redirects with `.with("connected", client)`; that flash is not visible to the page (no `flash` in the next Inertia response). Use `inertia::flash` if the server should say which client was connected. The frontend shows its own toast for now.

Answered by the server (test: `server/tests/interface_fixes.rs`, `server/tests/files.rs`):
- `PUT /admin/groups/{id}/members` accepts `{"userIds": []}`.
- `GET /admin/users` sends `hasMore`.
- `POST /login/flow/{token}` flashes `connected` (the client name); read it from `usePage().flash.connected` on the page after the redirect to `/files`.
- `PUT /files` without `onConflict` answers 409 `{"code": "already_exists", "field": null}` when the name is taken; `onConflict=rename` and `onConflict=replace` behave as before.


## Paging for folders with thousands of entries

Measured on the real binary: a folder with 8,033 files sends 2.8 MB of JSON and shows its first row after 1.5 s (the browser itself stays smooth, 25 to 37 DOM rows). Sorting and filtering run in the browser today, so paging needs them on the server.

Contract change in `crates/api`:

- Query on `GET /files`, `GET /files/folders/{id}`, `GET /files/folders/{id}/children`, `GET /s/{token}/folders/{id}`: `?sort=name|modified|size&dir=asc|desc&kind=&people=&modified=&after=&limit=`. `kind`, `people`, `modified` are the three filter chips of the UI (type, person, period). `limit` defaults to 200, at most 500.
- `FolderView` gets `total: i64` (all entries matching the filters), `folders: i64` (how many of them are folders; the grid needs it for its two sections), and `next: Option<String>` (an opaque keyset cursor over `(is_dir desc, sort key, id)`; no offsets, so inserts during scrolling do not shift pages). `entries` becomes the first window only.
- New `GET /files/folders/{id}/entries?...same query... &after=<cursor>` with output `FileList` plus `next: Option<String>`, used by the list while scrolling (JSON, not an Inertia visit, like `/children`).
- `POST /files/select` with the same filter query and output `{ ids: number[] }` (capped, 10,000) so that Ctrl+A on a folder that is only partly loaded can still act on everything.
- `GET /files/suggest` is unchanged.

UI side, when this exists: the virtual list asks for the next window when fewer than two screens of rows remain below, keeps rows by position, and reloads from the first window when the sort or a filter changes. Selection stays by id.

## `GET /home`: the start page ("Heute")

Idea and rules: `docs/home.md`. The page is built and shown in the mock (`/home?state=day|free|new|admin`); the target of `/` and the switcher stay unchanged until this exists.

Route in `crates/api/routes.toml`:

`"GET /home" = { page = "home/Home", props = "home: HomeView", access = "session" }`

Types in `crates/api` (one small part per service, every part may be missing; a part that fails or is slow is left out, never blocks the others):

```
HomeView {
  events:  Option<HomeEvents>,     // calendar
  waiting: Option<Vec<WaitingItem>>, // calendar, files, identity, quota
  recent:  Option<Vec<FileEntry>>, // files, at most 8, files I changed or opened last
  notes:   Option<Vec<AdminNote>>, // only for administrators, empty when all is well
}
HomeEvents { day: "today" | "tomorrow", items: Vec<HomeEvent> }   // "tomorrow" only when nothing is left today; items sorted by start
HomeEvent  { id: String, title: String, startMs: i64, endMs: i64, allDay: bool, location: String, joinUrl: Option<String>, color: String }
WaitingItem = tagged by `kind`:
  invitation { id, eventId, title, startMs: i64, organizer: String }   // participation status needs-action
  shared     { id, fileId: i64, name: String, by: String, at: i64, isDir: bool }   // newly shared with me, not yet opened
  notice     { id, noticeKind: String, details: Map<String,String>, at: i64 }       // NoticeView of identity, unread
  storage    { id, usedBytes: i64, quotaBytes: i64 }                                // only above 90 %
AdminNote { kind: "backup_old" | "update_available" | "storage_low", details: Map<String,String> }
   // backup_old {days}, update_available {version}, storage_low {percent}
```

Rules for the server:

- Only what the person may see; nothing from foreign servers. `events` come from the calendars the person can read, expanded for the day in the person's time zone (`Person.timeZone` or the browser zone sent as `?tz=`, to be decided by the server agent).
- `waiting` is ordered by urgency: invitations by start, then notices, then shared items, then storage. At most 6 items.
- All parts read in parallel in core, each with its own timeout (200 ms); target below 50 ms for 10,000 files and 1,000 events.
- Actions the page offers: an invitation has "Zusagen" and "Ablehnen" on the page itself. They call `POST /calendar/events/{eventId}/rsvp` with `{ status: "accepted" | "declined" }` (answer 204; changes the person's own participation status and sends the reply like CalDAV does); the page then reloads only `home`. Shared "Öffnen", notice "Ansehen" (`/account/security`), storage "Platz schaffen" are links.
- A brand-new account (no events, nothing waiting, nothing recent) gets all parts missing or empty; the page then shows the three first steps.

## Download of several files as one zip

Files offers "Herunterladen" for a selection of several files and folders. Needed from the server: `POST /files/download` with `{ ids: number[] }` answering a streamed `application/zip` (folders recursive, names unique inside the archive, `Content-Disposition` with a name such as `Dateien.zip`), access checked per node like a single download. Until it exists the action stays hidden for more than one selected node.
