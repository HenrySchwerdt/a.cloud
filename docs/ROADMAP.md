# Roadmap

## Now: core

Files, sharing, trash, versions, search, users, groups, admin, Nextcloud client sync, web app.

## In progress: identity

Single sign-on through OpenID Connect, two-factor, passkeys, sessions, audit log. No LDAP: directories connect through an identity provider.

## In progress: mail, calendar, contacts

Goal: one login, one calendar, one address book. No LDAP.

| Decision | Reason |
| --- | --- |
| Fork Stalwart v1.3.0 into `mail/`, built by us | No dependency on a foreign image |
| Keep only `AGPL-3.0` code, strip `LicenseRef-SEL` with `resources/scripts/ossify.py` | The rest is proprietary |
| Stalwart's SQL directory reads a PostgreSQL view over `users` | Shared bcrypt passwords replace LDAP |
| Stalwart is the only store for calendars and contacts | The core never grows a second one |
| The web app talks JMAP through our server | One session for everything |

Known limits: the SQL directory accepts one secret per account, so core app passwords do not open a mailbox. SCIM is proprietary and is not used. Outlook support comes from the AGPL part of the `exchange` crate and must be tested after stripping.

## Suite

The shell is built for several apps from the start: today, mail, chat, calendar, files, contacts, tasks. An app appears in it only once it works. Order: mail, calendar and contacts together with the core, then chat, then tasks. `nextcloud-parity.toml` tracks the rest.

## Later

S3 blob storage, document editing, calls.
