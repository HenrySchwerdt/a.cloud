# Services: all in one, or only what you want

Wish of the owner, 2026-12-16: the chat server is integrated into our bundle like the documents, and people either take everything or deploy single services on their own and connect them to the a.cloud instance, preferably over a private Docker network.

## Model

One repository, one version, one release. Each service is its own container with its own entry point, so it can crash, scale and update on its own. "All in one" is one compose file with everything switched on, not one container with everything inside.

| Service | Contains | Required |
| --- | --- | --- |
| cloud | sign-in, files, calendar, contacts, home, administration, the whole web interface | yes |
| office | conversion of foreign documents, later simultaneous editing | no |
| mail | Our own mail server on our core and framework (owner, 2026-12-16), same image as the cloud, started as its own process: it faces the internet and reads hostile input, so it runs apart from the web. See docs/mail.md | no |
| chat | Part of a.cloud itself, no separate server (owner, 2026-12-16): we speak the Matrix client protocol on our own core and PostgreSQL, like WebDAV and CalDAV, with the crates of Ruma. Switched on or off by a setting | no |
| calls | LiveKit (Go, Apache-2.0) and TURN | no |
| db | PostgreSQL, a separate database and user per service | yes |

`COMPOSE_PROFILES=office,mail,chat,calls` chooses, `all` takes everything. A small installation runs cloud and db only.

## Connection

- A private Docker network joins the services. Only Traefik and what must be reachable from outside (mail ports, media ports of calls) is published.
- The network is not the protection. Every service has its own key, created at pairing, and every call between services is authenticated. A service may only do what its role needs.
- Pairing: the administrator creates a one-time code in a.cloud, the service starts with it, exchanges keys and appears under Admin, Services, with version and health.
- The same works on another machine over TLS with the same keys. A private tunnel is recommended, not required.
- Each service describes itself: name, version, health, entry for the app switcher, part for the start page, part for the search. What is not there does not show up anywhere; what is down is shown as down and never blocks the rest.

## What this needs first

1. a.cloud becomes an OpenID Connect provider for its own services. Foreign providers (Authentik, Keycloak, Entra ID and others) stay a first-class option, as the owner stressed: they are connected once to a.cloud, and every service uses them through it. Mail, chat, calls and foreign programs then share one sign-in, two-factor included, and one place to block a person.
2. One event feed for accounts and groups (created, changed, blocked, deleted) so that services follow at once.
3. Backup and restore over all services with one command and one consistent point in time. Each service brings its own part.
4. A compatibility rule between versions of cloud and services, checked at pairing and start.

## Open questions

- Chat: which part of the Matrix client-server API do Element X and Element need, and how do we hold thousands of open sync requests over several replicas? Federation with other Matrix servers is not part of the first version.
- Can Traefik's routing be generated from the paired services, so nobody edits it by hand?
