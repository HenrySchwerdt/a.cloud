# a.cloud

A self-hosted cloud written in Rust that Nextcloud sync clients can talk to. One binary, PostgreSQL, a React web app delivered as Inertia pages by the same server.

License: AGPL-3.0-or-later, see `LICENSE`.

## What works

- **Files**: folders, upload and download with ranges, versions, trash, search, starred and recent files, team folders, sharing with people and groups, public links with password and expiry, previews.
- **Calendar**: day, week and month, repeating events, sharing, invitations between accounts. CalDAV for phones and Thunderbird.
- **Contacts**: labels, merging, import and export, shared address books. CardDAV.
- **Docs**: opens, edits and saves Word files and keeps what it does not know. In work: headers, footers and footnotes are kept in the file but not shown yet.
- **Sheets**: opens, edits and saves Excel files, formulas in German and English. First version: filters, borders and sheet tabs are still missing.
- **Accounts**: two-factor, passkeys, single sign-on through OpenID Connect, audit log, backup and restore.
- **Nextcloud clients**: WebDAV, chunked uploads, login flow v2 and the OCS endpoints the desktop and phone programs need.
- **AI agents**: a Model Context Protocol server, limited to chosen folders.

v0.1.0 is the first release (`docs/releases/v0.1.0.md`). `docs/feature-map.toml` lists every user-visible feature with the page where it lives, its endpoints and the test that proves it. `cargo xtask verify` fails when a named test or endpoint does not exist.

## What does not work yet

In work: the Slides editor, chat (Matrix inside a.cloud, `docs/chat.md`), a.cloud as sign-in provider for other programs. Planned: an own mail server (`docs/mail.md`), tasks, calls, S3 storage. See `docs/ROADMAP.md`.

## Quick start

Needs Docker with Compose v2. Running a.cloud takes about 1 GB of memory (the server is limited to 1 GB in `compose.yml`, PostgreSQL to another 1 GB). Building the image yourself needs about 2 GB of free memory for the Rust compiler and linker and takes around 10 minutes on a laptop; it uses 2 compiler jobs by default (`ACLOUD_BUILD_JOBS` in `deploy/.env` raises that, each job needs more memory). The release build uses thin link-time optimisation so that it fits on small machines. If you would rather not build, use the published image described below.

### 1. Start with Docker

```sh
deploy/setup.sh http://localhost:8080
docker compose -f deploy/compose.yml up -d --build
```

`setup.sh` writes `deploy/.env` with mode 0600 and generates the database password and the `APP_KEY`. It never overwrites a value that is already there. The first build compiles the server and takes a long time (several minutes on a laptop); later builds reuse the cache.

When `docker compose ps` shows `acloud` as healthy, open http://localhost:8080. The first page creates the first administrator. Or from the command line, in a terminal (the command asks for the password and cannot read it from a pipe):

```sh
docker compose -f deploy/compose.yml exec acloud /app/acloud user:create admin --admin
```

The server listens on `0.0.0.0:8080` inside the container and is published on `127.0.0.1:8080` only. The database is never published; it lives on an internal network. The root filesystem is read-only, all capabilities are dropped, and the container runs as a non-root user.

To check the installation from the outside: `cargo xtask smoke http://localhost:8080` (needs a Rust toolchain) signs in, uploads, downloads, shares and connects a client the way the Nextcloud app does.

Settings the server reads: `DATABASE_URL`, `DATA_DIR`, `APP_URL`, `APP_KEY`, `TRUSTED_PROXIES`, `PRODUCT_NAME`, `DB_MAX_CONNECTIONS`. Sessions and the cache live in PostgreSQL, so several replicas can share one database. Replicas also need the same `DATA_DIR`:

```sh
docker compose -f deploy/compose.yml -f deploy/compose.traefik.yml up -d --scale acloud=3
```

With the default named volume that works on one host. Across hosts, mount a shared file system at `/data`. Keep `replicas * DB_MAX_CONNECTIONS` below PostgreSQL's `max_connections` (100 in `compose.yml`).

The image builds for `linux/amd64` and `linux/arm64`: `docker buildx build --platform linux/amd64,linux/arm64 -f deploy/Dockerfile .`. Build each architecture on a native builder; emulated Rust release builds are very slow.

### Without building: the published image

The workflow `.github/workflows/image.yml` builds the image natively for `linux/amd64` and `linux/arm64` and combines them into one multi-architecture tag on the GitHub container registry. It runs only when a version tag such as `v0.1.0` is pushed (or by hand from the Actions page), and nothing is published until the owner of the repository does that. Once an image exists, skip the build:

```sh
deploy/setup.sh http://localhost:8080
ACLOUD_IMAGE=ghcr.io/OWNER/REPOSITORY:0.1.0 docker compose -f deploy/compose.yml up -d --no-build
```

Put `ACLOUD_IMAGE=...` into `deploy/.env` to keep it for later commands. Pin the version, and check the image digest if you want to be sure what runs.

## Backup and restore

`backup:create` writes a consistent copy of the database and every stored file into a new directory while the server keeps running. It reads one database snapshot, verifies each file by its hash while copying, writes a manifest with a checksum per table, and holds the hourly blob sweep off until it is done. `backup:restore` loads such a directory into an empty, migrated instance, checks every checksum first and changes nothing if one is wrong.

The backup holds password hashes, secrets and all files. The command creates the directory with mode 0700 and everything inside with 0600; keep it private and store it encrypted.

The application key encrypts the two-factor and single sign-on secrets in the database. With the Docker setup `APP_KEY` comes from `deploy/.env`, so it is not part of the backup (the manifest records only a fingerprint). Keep `deploy/.env` safe: restore refuses a target whose `APP_KEY` has another fingerprint. Without `APP_KEY` in the environment the key lives in `DATA_DIR/app.key` and is copied into the backup as `app.key` (mode 0600), then put back on restore.

Create a directory the container user (uid 65532) may write to, and run the command in a one-off container that mounts it:

```sh
sudo install -d -m 0700 -o 65532 -g 65532 /srv/acloud-backups
docker compose -f deploy/compose.yml run --rm -v /srv/acloud-backups:/backups acloud \
  backup:create /backups/$(date +%Y-%m-%d-%H%M)
```

Run that nightly from cron on the Docker host:

```cron
15 2 * * * cd /opt/acloud && docker compose -f deploy/compose.yml run --rm -T -v /srv/acloud-backups:/backups acloud backup:create /backups/$(date +\%Y-\%m-\%d-\%H\%M) >> /var/log/acloud-backup.log 2>&1
```

The command refuses a directory that already holds a backup, so every run needs a new name; delete old directories yourself. Copy them off the machine (rsync, restic, rclone).

To restore on a new machine: set up the new instance (`deploy/setup.sh`, put the old `APP_KEY` into `deploy/.env`), start only the database, and run the restore before the first start of the server. The target must have no users and no files.

```sh
docker compose -f deploy/compose.yml up -d db
docker compose -f deploy/compose.yml run --rm -v /srv/acloud-backups:/backups:ro acloud \
  backup:restore /backups/2026-12-16-0215
docker compose -f deploy/compose.yml up -d
```

## Traefik

`deploy/compose.traefik.yml` puts a.cloud behind an existing Traefik v3. Set these in `deploy/.env`:

| Variable | Default | Meaning |
| --- | --- | --- |
| `ACLOUD_HOST` | from `APP_URL` | host name the router matches |
| `ACLOUD_EDGE_NETWORK` | `acloud-edge` | network created for the link between Traefik and a.cloud |
| `ACLOUD_EDGE_SUBNET` | `172.31.250.0/24` | its fixed subnet, the only place `X-Forwarded-For` is believed |
| `TRAEFIK_ENTRYPOINT` | `websecure` | entry point name |
| `TRAEFIK_CERTRESOLVER` | `letsencrypt` | certificate resolver name |

```sh
docker compose -f deploy/compose.yml -f deploy/compose.traefik.yml up -d
```

a.cloud believes the client address in `X-Forwarded-For` only when the connection comes from `TRUSTED_PROXIES`, and every per-address limit (login throttle, transfer caps) depends on it. `compose.yml` therefore trusts nobody. The Traefik override creates a dedicated network `acloud-edge` with a fixed subnet, attaches a.cloud to it and nothing else, and trusts exactly that subnet. Your Traefik must join this network and nobody else may, otherwise that container could forge addresses. With Traefik in Docker Compose:

```yaml
services:
  traefik:
    networks: [default, acloud-edge]
networks:
  acloud-edge:
    external: true
```

or once by hand: `docker network connect acloud-edge <traefik container>`. If the subnet collides with one of yours, change `ACLOUD_EDGE_SUBNET`. Without Traefik in Docker (a proxy on the host or another machine), set `TRUSTED_PROXIES` yourself to that proxy's address, never to a whole private range.

The override stops publishing the port, speaks HTTP/1.1 to the backend (set `ACLOUD_BACKEND_SCHEME=h2c` in `deploy/.env` for HTTP/2 cleartext, which measured slower for large bodies, see Throughput), adds security headers, health-checks `/status.php`, and sets no request body limit, so there is no buffering middleware in the way of large uploads.

Traefik's read and write timeouts are an entry point setting and cannot be set from labels. Large uploads and downloads need them raised in Traefik's static configuration, or the proxy cuts long transfers:

```yaml
entryPoints:
  websecure:
    transport:
      respondingTimeouts:
        readTimeout: 0s
        writeTimeout: 0s
        idleTimeout: 180s
```

`0s` means no timeout. `/.well-known` redirects are not served yet.

To try the whole thing locally with its own Traefik and a self-signed certificate (a demo, not for production: the self-signed certificate, and Traefik reads container labels through a read-only Docker API proxy that still sees every container on the host):

```sh
docker compose -p acloud-demo --env-file deploy/.env --env-file deploy/demo.env \
  -f deploy/compose.yml -f deploy/compose.traefik.yml -f deploy/compose.demo.yml up -d --build
```

Then open `https://acloud.localhost:8443` and accept the certificate warning.

Base images are pinned by digest in `deploy/Dockerfile`, `compose.yml` and `compose.demo.yml`, so a rebuild never silently picks up a different image. To update one, look up the new digest of the tag (`docker buildx imagetools inspect <image:tag>`) and replace it together with the tag.

## Connecting Nextcloud clients

1. Install the Nextcloud desktop or mobile app.
2. Enter your `APP_URL` as the server address (for a first look: `http://localhost:8080`; the mobile apps warn about plain http, see Traefik above for https).
3. The app opens a browser page (login flow v2). Sign in there and press the approve button.
4. The app receives an app password and starts syncing. You can revoke it later under Account, Connected apps.

Without a browser flow, create an app password on that page and use it with your user name in any WebDAV client at `/remote.php/dav/files/<user>/`. With two-factor authentication turned on, only app passwords work for WebDAV and the client protocol.

## Single sign-on with Keycloak

Single sign-on uses OpenID Connect with PKCE, state and a fully validated ID token. In the administration under Single sign-on you add providers; several can exist at once.

1. In Keycloak create a client (client type OpenID Connect, client authentication on, standard flow on). Valid redirect URI: `<APP_URL>/auth/sso/<slug>/callback`, where `<slug>` is the short name you give the provider here, for example `keycloak`. Back-channel logout URL: `<APP_URL>/auth/sso/<slug>/backchannel-logout`.
2. In a.cloud open Administration, Single sign-on, add a provider: the slug, a label for the button, the issuer (`https://keycloak.example.com/realms/<realm>`), the client ID and the client secret.
3. Choose how people arrive: create accounts on first sign-in, link by verified email, restrict by email domain or group. The mapping fields name the claims for user name, display name, email, quota, groups and the administrator role.
4. The login page now shows a button per provider. "Single sign-on only" turns password sign-in off for everybody except an administrator who still has a password (the emergency administrator).

The server refuses issuers on private or insecure addresses, so a Keycloak on `localhost` or `http` is rejected. For a test setup on one machine set `OIDC_ALLOW_PRIVATE_NETWORKS=true` in `deploy/.env`; do not set it in production. `server/tests/keycloak/` holds a Keycloak with a ready realm that the automated tests use.

## Previews of PDF and text files

Thumbnails of PDF, text and Markdown files are made by a separate process, `acloud-render`, that gets the file on its standard input, has CPU, memory and core-dump limits, and a 15 second timeout. On Linux it also drops all file system access, TCP and UDP network access and signals to other processes with Landlock (the newest ABI the kernel knows, best effort) before it reads a byte. The same holds for the converter of documents, spreadsheets and presentations, `acloud-office`. Landlock needs kernel 5.13 or newer built with `CONFIG_SECURITY_LANDLOCK` and `landlock` in the active security modules (`lsm=` on the kernel command line, or the default list of your distribution). On a kernel without it the child processes refuse to run, so previews and Office files fail, unless you set `ACLOUD_ALLOW_UNCONFINED=1` (in `deploy/.env`, passed on by `compose.yml`); the server then logs a warning once per start that the child runs with CPU and memory limits only. Docker Desktop's virtual machine has no Landlock, Ubuntu 24.04 has. The Linux test that proves the confinement fails instead of skipping when the environment variable `CI` is set.

## Throughput

One 512 MB file, one WebDAV `PUT` and one `GET` with curl, three runs each. Every number below was measured on 2026-12-16 with a build of the profile that was then called `quick` (thin LTO, 16 codegen units): the native process is that build, the Docker rows ran in the image `acloud:local` built from it. These are the same settings the release profile has now, but no number below was measured with the current release image. Both sets ran on the same Apple silicon laptop while other work was running on it.

| Where | Protocol | Upload MB/s | Download MB/s |
| --- | --- | --- | --- |
| Native process, no Docker | HTTP/1.1 | 221 to 395 | 713 to 2923 (page cache) |
| Native process, no Docker | h2c | 161 to 285 | 466 to 607 |
| Docker Desktop, published port | HTTP/1.1 | 64 to 86 | 89 to 117 |
| Docker Desktop, published port | h2c | 46 to 55 | 1 to 48 (the run ended when Docker Desktop restarted) |
| Docker Desktop, plain nginx serving the same file | HTTP/1.1 | | 94 to 131 |

Reading the table: inside Docker Desktop the published port is the limit, since nginx serving a static file through it is no faster than a.cloud. On Linux or natively a.cloud is limited by the disk. HTTP/1.1 was faster than h2c for large bodies in both settings, which is why Traefik talks HTTP/1.1 to the backend by default. Traefik itself was not measured. `cargo xtask bench <url> --user <name> --password <app password>` repeats the upload and download measurement over HTTP/1.1.

## Benchmarks

`bench/run.sh` compares a.cloud with the official `nextcloud:35.0.4-apache` and `nextcloud:35.0.4-fpm` images (`NEXTCLOUD_VERSION` changes the version), each with PostgreSQL and Redis, tuned as Nextcloud recommends (opcache, APCu, Redis locking, an app password). All app containers get the same CPU and memory limits and the same data, and `oha` runs in a container. It prints a markdown table with p50, p99 and throughput together with the machine and the image versions. A table is only worth something from a quiet machine; there are no published numbers.

## Development

Requires the Rust toolchain from `rust-version` in `Cargo.toml`, PostgreSQL, Node 24 and pnpm.

```sh
export DATABASE_URL=postgres://acloud@127.0.0.1:5499/acloud
cargo xtask verify            # every rule of AGENTS.md as a check, with file:line and the fix
cargo xtask verify --only react
cargo xtask ci                # fmt, clippy, tests, web lint, typecheck, test, build, verify
cargo xtask smoke http://127.0.0.1:8080 --user NAME --password APP_PASSWORD_OR_PASSWORD
cargo xtask nextcloud-drift   # recorded upstream files that changed since the pinned commit
```

Tests run against a real PostgreSQL from `DATABASE_URL`. `AGENTS.md` describes the layout and the rules; the rules are enforced by `xtask`, not by prose. Continuous integration (`.github/workflows/ci.yml`) runs `cargo xtask ci`; a weekly workflow runs `cargo xtask nextcloud-drift`.
