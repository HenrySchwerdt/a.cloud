# Mail: SMTP as built, and what is still planned

Read `docs/mail.md` and `docs/mail-security.md` first. This file records what `crates/mail` (SMTP, submission, outbound) does today and the design of what is not built yet. Test names carry the catalogue ids of `docs/mail-security.md`.

## Shape

| Part | Where |
| --- | --- |
| Listeners and sessions: port 25, 587 with STARTTLS, 465 with implicit TLS | `crates/mail/src/smtp` |
| App-token sign-in with throttling and audit, shared with IMAP | `crates/mail/src/auth.rs` |
| rustls server configuration from PEM files, shared with IMAP | `crates/mail/src/tls.rs` |
| DNS cache and resolver for SPF, DKIM, DMARC, ARC and MX lookups | `crates/mail/src/dns.rs` |
| Outbound worker, DKIM signing, notices of failure | `crates/mail/src/outbound` |
| The `mail:serve` and `mail:healthcheck` commands | `server/src/console/mail_*.rs`, config in `server/src/config/mail.rs` |
| Container `mail` (profile `mail`), ports 25, 465, 587, 143 and 993 mapped to unprivileged ports inside; IMAP runs in the same `mail:serve` process | `deploy/compose.yml` |

## Decisions in the code

- Data framing is our own scanner: the end of data is exactly `CRLF.CRLF`. `smtp-proto`'s `DataReceiver` also ends on `CRLF.CR..LF`, which opens a smuggling hole, so it is not used. Bare LF and bare CR are refused with `554 5.6.0` after reading to the real end (owner decision 1).
- Command lines must end in CRLF without any other CR or LF, at most 4096 octets, else the session ends.
- Anything after `STARTTLS` in the same read ends the session; state is reset after the handshake.
- Sign-in uses `Tokens::authenticate_app_token`, which never falls back to the account password (owner decision 3).
- A message is stored by `Mail::deliver_with` or `Mail::enqueue` before the `250` is written.
- Inbound DMARC uses the `From` that `mail-auth` selects; a message without exactly one author domain is refused. A DKIM signature with `l=` shorter than the body is dropped before DMARC (owner decision 2).
- Submission checks every address of `From` and `Sender` with two parsers (`mail-parser` and `mail-auth`) and refuses when they disagree.
- Sent copies are made by the client (IMAP APPEND); the server does not store one.

## Planned

- **MTA-STS and DANE on outbound** (`mail.outbound.mta-sts-dane`): fetch `https://mta-sts.<domain>/.well-known/mta-sts.txt` once per `id` change with no redirects, 64 KiB and 30 s limits, cache for `max_age` (cap one year) in a table of core; TLSA lookups only through a validating resolver. With an enforcing policy or usable TLSA records the worker uses `mail_send::smtp::tls::build_tls_connector(false)` (name validation) and treats failure as temporary. Today STARTTLS is opportunistic and certificates are not validated.
- **Interface for domain setup**: the JSON routes under `/admin/mail/domains` exist (`crates/api/routes.toml`, `server/src/http/handlers/admin_mail.rs`, records and live check in `crates/mail/src/setup.rs`). Missing: the web page, MTA-STS and TLS-RPT records, addresses and aliases per domain, key rotation with an overlap period.
- **Per-domain concurrency** is built (`DeliveryConfig::per_domain` and `max_concurrent`); a per-destination backoff after repeated failures is not.
- **Persistent sending limits** (SB-14, SB-15): the per-account and per-recipient hourly limits live in memory (`core::throttle`). They need a table in core so a restart does not reset them. No per-day total yet.
- **Abuse ban** (limits table 1.1): bans per /64 are in memory in `smtp/guard.rs`; the failed-login counters are in core already.
- **Notice on a failed notice** (QU-04): `claim_dsn_due` marks the notice as sent before it is stored. Core needs a way to release a claim when storing the notice fails.
- **TLS 1.0 and 1.1 handshake test** (SM-25): the server config offers only TLS 1.2 and 1.3 by construction (`tls::server_config`); a test with a raw ClientHello for TLS 1.1 is missing.
- **ARC sealing, SPF/DKIM/DMARC reports, DSN and DELIVERBY extensions, REQUIRETLS, SMTPUTF8**: not advertised and refused with 555 where a parameter asks for them.
- **Fuzz targets** (`smtp_command`, `dkim_signature`, ...) and the process-kill durability run (R-4).
