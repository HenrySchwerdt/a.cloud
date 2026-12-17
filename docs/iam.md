# Central permissions (IAM)

One place where an administrator understands and controls who may do what, in every app.
The owner's wish: everything in one admin dashboard, well explained, not per app: IAM plus rules.
This page is the design. The backend is `crates/core/src/iam/`, the dashboard data is in
`crates/api/src/iam.rs`, the endpoints are `/admin/iam/*`. The web UI comes later.

## Principle

Core is the single source of truth. A handler never works out access itself. It asks core, core asks
`Iam`. The grants stay where they live (spaces, projects, shares, team folders) because they are data
the apps edit. `Iam` turns a grant into a role, a role into actions, and then applies the rules on top.

## 1. Inventory of today's decisions

Status: **iam** goes through `Iam` now. **mapped** is described in section 3 and keeps its own check until
it moves. **open** is not handled yet.

| App | Decision | Where | Status |
| --- | --- | --- | --- |
| site | Administrator flag (`users.is_admin`) | `migrations/0001_core.sql:10`, `server/src/http/middleware/admin_only.rs:16` | iam (site role `admin`, `iam.manage`); the `/admin` middleware stays as the HTTP gate |
| site | First administrator only while no user exists | `crates/core/src/users.rs:131` | open, bootstrap, not a permission |
| site | OCS admin only | `server/src/http/handlers/nextcloud/groupfolders.rs:57`, `nextcloud/user.rs:25` | open |
| wiki | Space role: grant, group grant, space default, owner = admin (view 1 < comment 2 < edit 3 < admin 4) | `migrations/0700_wiki.sql:159` `wiki_space_role` | iam (grant source) |
| wiki | Page role: space role, unpublished drafts hidden from others, view and edit restrictions inherited down the tree, space admins exempt | `migrations/0700_wiki.sql:173` `wiki_page_role` | iam (grant source) |
| wiki | `require_space`, `require_page`, `require_editable` check the role against the needed level | `crates/core/src/wiki/access.rs:36-80` | iam (`wiki.page.*`, `wiki.space.manage`) |
| wiki | Who may set page restrictions: edit rights | `crates/core/src/wiki/restrictions.rs:21-30` | iam, `wiki.page.restrict`, default rule: space admins only |
| wiki | Delete a comment: author, or `wiki.comment.moderate`; resolve: `wiki.page.comment` | `crates/core/src/wiki/comments.rs` | iam (editing stays author only: it is identity, not a permission) |
| wiki | Space grants, settings, archive, delete need admin | `crates/core/src/wiki/spaces.rs:148-221` via `require_space` | iam (`wiki.space.manage`) |
| projects | Project role viewer 1 < member 2 < administrator 3 | `migrations/0750_projects.sql:36` `project_role` | iam (grant source) |
| projects | `require` and `issue_access` | `crates/core/src/projects/access.rs:14-30` | iam (`projects.project.view`, `projects.issue.edit`, `projects.project.administer`) |
| projects | Delete a comment: author, or `projects.comment.moderate` | `crates/core/src/projects/comments.rs` | iam |
| projects | HTTP policy `view`, `edit`, `administer` | `server/src/policies/project.rs` | iam: `ProjectAccess` holds three decisions from core |
| files | Permission bits READ, UPDATE, CREATE, DELETE, SHARE on a node, effective rights from ownership, shares and team folders | `crates/core/src/files/mod.rs:60-82`, `migrations/0004_effective_rights.sql` | iam for every locked write path (`files::txn::begin_locked`, `granted`), and in every `Files` read that returns entries (`Files::lensed`): the entry's permission bits are what the rules leave, so buttons the rules forbid do not show |
| files | Move, copy and trash need rights on both sides | `crates/core/src/files/relocate.rs:67,143`, `files/trash.rs:69,130` | mapped |
| files | A share cannot exceed the permissions its creator holds | `crates/core/src/shares/write.rs:36-42`, `shares/prune.rs:28` | mapped (ceiling stays: it is what stops privilege escalation) |
| files | Create a public link, and open one | `crates/core/src/shares/write.rs` `create`, `shares/link.rs` `require_link_allowed` | iam (`files.share.link`). Opening evaluates the link's creator, so a rule that turns external sharing off, or bars a guest group, also closes the links that already exist (they answer not found) |
| files | Share with another server (OCS share types 6 and 9) | `server/src/http/handlers/nextcloud/shares.rs` | iam (`files.share.federated`). No federation transport exists yet, so the rule only decides between 403 and the unknown-type answer |
| office | Open and save a document, workbook or presentation | `server/src/http/handlers/office_editors.rs`, `server/src/support/office_save.rs` | iam (`office.doc.view`, `office.doc.comment`, `office.doc.edit`, evaluated on the file node with its effective bits) |
| calls | Start a room, switch chat on, admit guests | `crates/core/src/calls/rooms.rs`, `calls/admissions.rs` | iam (`calls.room.start`, `calls.room.host`, `calls.guest.admit`); the owner is the host |
| files | Team folders: access is shares to groups, so it is the file bits above; purge needs the account to be deleted | `crates/core/src/teams/write.rs:249` | iam through the file bits; the purge condition is a lifecycle rule, not a permission |
| files | Locks held by someone else | `crates/core/src/locks.rs:276` | open, not a permission |
| calendar, contacts | Collection role busy < view < edit < manage < owner | `crates/core/src/collections/roles.rs` | iam (`collections.items.read`, `collections.items.write`, `collections.sharing.manage`) through `Access.grants` and `Target.grants`; listings and DAV still read the role |
| calendar, contacts | Sharing: who may grant what | `crates/core/src/collections/sharing.rs` | iam for the right to manage; the hierarchy between roles (nobody grants more than they hold) stays as the ceiling |
| calendar | Masked events refuse writing, scheduling guard | `crates/core/src/calendar/service.rs:144`, `calendar/schedule/guard.rs:9`, `calendar/edit.rs:228`, `calendar/admin.rs:38` | open |
| contacts | Address book owner only | `crates/core/src/contacts/books.rs:79` | open |
| chat | Room membership view (joined, invited, outside) and power levels | `crates/core/src/chat/room.rs:50`, `chat/state.rs:74,122`, `chat/receipts.rs:35,144` | actions and roles in the catalogue (`chat.room.*`), the session building chat calls `Iam::require_held` |
| mail | Mailbox access per account | `crates/mail` | actions and roles in the catalogue (`mail.mailbox.*`) |

## 2. Model

**Principals.** A user or a group. A person acts with their own id. Group membership comes from
`group_members`. Rules may name a user or a group; grants keep naming both as before.

**Resources.** `kind` and `id`:

| Kind | App | Notes |
| --- | --- | --- |
| `system` | site | The whole cloud. Holds site-wide actions such as creating links and managing rules |
| `collection` | calendars, contacts | One calendar or address book (`dav_collections.id`) |
| `node` | files | One file or folder. A rule applies to the app, not to one node |
| `call` | calls | A call room (`call_rooms.id`); the owner holds `host` |
| `room`, `mailbox` | chat, mail | Reserved; the app resolves the grant itself and passes it with `require_held` |
| `space`, `page` | wiki | A page lies in a space. A rule scoped to a space applies to its pages |
| `project` | projects | |

New apps add kinds here. A kind belongs to exactly one **ladder**: the ordered roles of its app.

**Actions.** A dotted id per app: `wiki.page.view`, `wiki.page.comment`, `wiki.page.edit`,
`wiki.page.restrict`, `wiki.space.manage`, `projects.project.view`, `projects.issue.edit`,
`projects.project.administer`, `files.share.link`, `iam.manage`. The list is `iam::catalogue::ACTIONS`, each
with a plain sentence for the dashboard. `grantable = false` marks actions a rule may never give out
(`iam.manage`).

**Roles.** A role is a bundle of actions at one level of a ladder. They are built in, per app:

| Ladder | Roles (low to high) |
| --- | --- |
| site | `user`, `admin` |
| wiki | `view`, `comment`, `edit`, `admin` |
| projects | `viewer`, `member`, `admin` |
| collections | `busy`, `view`, `edit`, `manage`, `owner` |
| files | `viewer`, `editor`, `full` (named from the permission bits; the bits themselves decide) |
| chat | `member`, `moderator` |
| calls | `participant`, `host` |
| mail | `reader`, `sender`, `owner` |

A person holds a role on a resource because a grant says so; the grant tables are unchanged. Custom roles
are not part of this step; the catalogue is code so the dashboard can explain it and a release cannot
silently change it.

**Rules.** Stored in `iam_rules` (migration 0800), edited by site administrators only:

| Field | Meaning |
| --- | --- |
| effect | `allow` or `deny` |
| actions | One to 32 actions of one app |
| principal | Everyone, or one user, or one group |
| scope | Everything of that app, or one space, page or project |
| condition | `always`, or `role_below(role)`: the person's role on the resource is lower than `role` (deny rules only) |
| enabled | Switch off without deleting |

Built-in rules cannot be deleted or rewritten, only switched on or off. The first one is
**"Only space admins may restrict pages"**: deny `wiki.page.restrict` when the role is below `admin`.
Examples of the same shape:

* external sharing off: deny `files.share.link`, everyone, always
* guests may not share outside: deny `files.share.link`, group "guests", always
* a team may edit one space: allow `wiki.page.edit`, group, scope space

## 3. How existing grants map, without a change in behaviour

| Today | Becomes |
| --- | --- |
| `wiki_space_role` rank 1-4 and `wiki_page_role` | Held wiki role `view`, `comment`, `edit`, `admin`; rank 0 is "no access" and answers not found, as before |
| `project_role` level 1-3 | Held project role `viewer`, `member`, `admin`; 0 is not found |
| `users.is_admin` | Site role `admin`, otherwise `user` |
| File permission bits (own 31, or `share_bits`) | Each bit is an action; the role name is only a label. Rules remove bits (deny) or add them (allow) after the SQL has computed the effective bits; a node with no bits stays not found |
| Collection role `busy`..`owner` | Held collection role 1-5 |

The role bundles are written so that each existing minimum is the same as before: `need >= view` is
`wiki.page.view`, `need >= comment` is `wiki.page.comment`, `need >= edit` is `wiki.page.edit`, `need = admin`
is `wiki.space.manage`; project `viewer`, `member`, `admin` are `project.view`, `issue.edit`, `project.administer`.
Error answers are kept: no access is not found (404), too low is forbidden (403).

The only intended change is the one the owner asked for: editing is no longer enough to restrict a page.
The built-in rule starts enabled. The two wiki tests that restricted as an editor now do so as a space admin
or switch the rule off, and say so.

## 4. Evaluation order

`Iam::authorize(user, action, resource, held)`:

1. **Hidden.** The person holds no role on the resource: not found. Nothing below can change this, so an
   `allow` rule can never reveal a page that a restriction or a missing grant hides.
2. **Role.** The held role includes the action: allowed. Otherwise denied for now.
3. **Allow rules** that are enabled, name the action, match the principal (user, or group by membership) and
   the scope: if the action is `grantable`, it is allowed.
4. **Deny rules**, last: any matching enabled rule whose condition holds denies.

Deny wins: a deny rule overrides the role and every allow rule, whatever the rule ids. Default is deny.
Every step is kept as `Decision.steps`, with the rule id, so the explainer prints what happened.

**Handlers** call `iam.require(...)`, or the app's own entry point which calls it (`wiki.require_page`,
`projects.require`, `shares.create`). The HTTP layer keeps the framework's policies and gates for what
they fit: `ensure_admin` for `/admin`, the project policy for views. They are not a second source.

**Caching.** Roles live in code. Rules are few and are read into an `Arc` snapshot that is reused for two
seconds. A write through `Iam` clears the snapshot of this process at once; another process picks the
change up within two seconds. A decision itself is not cached, because a grant change must act at once and
the grant lookups are single indexed queries that the app made anyway. Group membership is read only when
a matching rule names a group.

**Listings.** `Iam::file_lens(user)` reads the rules snapshot and, only if a rule names a group, the person's groups: at most two lookups per listing. `FileLens::effective(bits)` then applies the same `resolve` as a check to each entry in memory, so a rule shows in listing flags with no query per entry. File rules cannot be scoped to a node, so the lens needs no node lookups.

**Cost.** A check on a hot path costs the lookup of the role, which the app usually has already, plus nothing for rules (the snapshot is in memory) and one indexed query for group membership only when a matching rule names a group. A listing never asks IAM per entry: file listings read the effective bits from the same SQL as before. Tests count checks and lookups with `Iam::checks_made` and `Iam::lookups_made` (feature `testing`): a 2000 entry listing makes none, one write at most 10 checks and 2 lookups, and a wiki read stays at one check and no lookup however many rules exist.

## 5. Explainer

All through one code path, so it cannot disagree with the real check:

| Question | Core | Endpoint |
| --- | --- | --- |
| May this person do this to that? Why? | `Iam::explain` | `POST /admin/iam/check` |
| Who can do this to that? | `Iam::who_can` (every account, at most 1000, through `decide`) | `POST /admin/iam/who-can` |
| What can this person do? | `Iam::what_can` (site, every space and project they hold, allowed and denied actions) | `GET /admin/iam/users/{id}/access` |
| Roles and actions | `iam::catalogue` | `GET /admin/iam/catalogue` |
| Rules | `list_rules`, `create_rule`, `update_rule`, `delete_rule` | `/admin/iam/rules` |

## 6. Audit log

Uses the existing append-only `audit_events` (migration 0102), same retention and the same page
`/admin/audit?action=iam.`:

| Action | When | Outcome |
| --- | --- | --- |
| `iam.rule.create`, `iam.rule.update`, `iam.rule.delete` | an administrator edits a rule (actor, rule, effect, actions, enabled) | ok |
| `iam.decision.deny` | a rule denied something (actor, action, resource, rule id, reason). A plain "your role is too low" is not logged: it would flood the log | fail |

## 7. Safeguards

* Only site administrators read or edit rules, explain, and search who can do what.
* `iam.*` actions cannot be given by an allow rule.
* Allow rules widen only what a person already sees; they never open hidden resources.
* Deny conditions only reference roles of the rule's own app. Scopes must exist.
* Built-in rules cannot be deleted.
* The share ceiling (nobody shares more than they hold) is kept as it is.

## 8. Open

* DAV collection listings and the collection role flags the web reads (`may_write`, `may_admin`) still derive from the role, not from the grants.
* A rule cannot be scoped to a single file or folder, because a folder rule would have to cover everything
  below it.
* Chat stays on Matrix power levels (owner's decision): its actions are in the catalogue for the explainer only, and rooms are not an IAM resource. Chat rooms have text ids (`!room:server`) and Matrix owns membership and power levels, so a room cannot be
  a `Resource` yet. The catalogue has `chat.room.read`, `send` and `moderate`; invite and a text resource id
  need a decision with the chat owner. Mail delegation does not exist in the mail crate yet.
* Federation has no transport; its rule only decides the answer to OCS share types 6 and 9.
* Wiki comment editing and the sharing role hierarchy stay as they are: one is identity, the other is the
  ceiling that stops escalation.
* Custom roles (stored bundles) and rules on groups of resources.
* The dashboard UI.
