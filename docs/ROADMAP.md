# Roadmap

## Now: core

Files, sharing, trash, versions, search, users, groups, admin, Nextcloud client sync, web app.

## In progress: identity

Single sign-on through OpenID Connect, two-factor, passkeys, sessions, audit log. No LDAP: directories connect through an identity provider.

## Mail: our own server

Decision of the owner, 2026-12-16: a.cloud gets its own mail server, part of the suite and built on our framework like WebDAV, CalDAV and Matrix. It replaces the earlier plan of a Stalwart fork. Stalwart is the reference for behaviour and for security, not a component. The brief, ready for whoever builds it, is `docs/mail.md`.

- Stalwart is the reference, its free parser crates are the building blocks.
- Must work with Thunderbird and Outlook, next to Apple and Android.
- One account syncs mail, calendar, contacts and tasks; there is one calendar, one address book and one task list, all in our core.
- Chat (Matrix inside our app, `docs/chat.md`) and video (optional LiveKit service) are joined to it: meeting link in the invitation, join from the event, the message and Home.
- Open for the owner: how far Outlook support goes beyond IMAP, and whether code under AGPL-3.0-only may be taken in.

## Suite

The shell is built for several apps from the start: today, mail, chat, calendar, files, contacts, tasks. An app appears in it only once it works. Order: files, calendar, contacts and documents, then chat, then mail, then tasks. `nextcloud-parity.toml` tracks the rest.

## Later

S3 blob storage, document editing, calls.
