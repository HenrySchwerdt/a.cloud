# Cleanup round

Goals set by the owner on 2026-12-16, measured against the baseline below:

| Goal | Measure |
| --- | --- |
| 20 % less network traffic | bytes over the wire for a cold load of each app, a cached load, and a switch between apps |
| 20 % less code | lines of Rust and TypeScript outside tests and generated files |
| 20 % more performance | WebDAV throughput (`cargo xtask bench`), page response time, server memory |
| A clean structure and architecture | `cargo xtask verify` enforces the layering; no duplicate component, module or API |

## Baseline at 77888ab

### Code

Lines in `.rs`, `.ts` and `.tsx` files tracked by git, without generated files.

| Area | Source | Tests |
| --- | ---: | ---: |
| crates/core | 33 615 | 19 386 |
| crates/api | 4 741 | 62 |
| crates/dav | 8 737 | 5 116 |
| crates/render | 410 | 224 |
| crates/office | 11 404 | 2 322 |
| crates/mcp | 873 | 563 |
| crates/mail | 8 416 | 5 209 |
| crates/matrix | 5 740 | 1 998 |
| server/src | 17 510 | 10 627 |
| server/resources/js | 46 241 | 4 033 |
| xtask | 7 431 | |
| **Source total** | **145 118** | |

Target: at most 116 100 lines of source.

### Frontend bundle

`server/public/build`: 121 JavaScript files, 3 799 KiB of JavaScript and 114 KiB of CSS before compression.
The largest chunks are livekit-client (599 KiB), Button (419 KiB, the shared Material UI code), office (394 KiB),
shell (304 KiB), Calendar (225 KiB), projects (225 KiB) and react (214 KiB).

### Network

Chromium through Playwright, signed in, against the seeded screenshot instance. Bytes are the encoded
(compressed) sizes on the wire.

| Page | Cold load | of it JavaScript | Requests | Cached load |
| --- | ---: | ---: | ---: | ---: |
| /home | 625 KiB | 554 KiB | 57 | 8.4 KiB |
| /files | 582 KiB | 520 KiB | 49 | 8.2 KiB |
| /calendar | 707 KiB | 635 KiB | 57 | 10.8 KiB |
| /contacts | 613 KiB | 548 KiB | 52 | 11.5 KiB |
| /meet | 637 KiB | 570 KiB | 54 | 8.9 KiB |
| /wiki | 597 KiB | 514 KiB | 47 | 9.5 KiB |
| /account | 613 KiB | 550 KiB | 50 | 8.2 KiB |
| /admin | 590 KiB | 529 KiB | 47 | 8.0 KiB |

The app switcher and the navigation are already Inertia visits (the theme sets Inertia's `Link` as the
default link component). Links rendered by `ui/Button.tsx` and `IconLink` with `component="a"` are full
document loads: about 50 requests and 17 KiB per click, for example the onboarding buttons on /home and
the user menu.

### Network after the first round

Same method, measured on the merged network round (cold load, KiB on the wire, requests):

| Page | Before | After | Change | Requests |
| --- | ---: | ---: | ---: | --- |
| /home | 627 | 352 | -44 % | 56 -> 24 |
| /files | 584 | 393 | -33 % | 47 -> 26 |
| /calendar | 708 | 438 | -38 % | 55 -> 23 |
| /contacts | 614 | 390 | -37 % | 50 -> 25 |
| /meet | 638 | 343 | -46 % | 52 -> 17 |
| /wiki | 576 | 350 | -39 % | 44 -> 20 |
| /projects | 640 | 412 | -36 % | 45 -> 25 |
| /account | 614 | 382 | -38 % | 48 -> 26 |
| /admin | 592 | 371 | -37 % | 45 -> 23 |

A cached reload is 2.6 to 5.9 KiB instead of 7.6 to 11.3, because HTML is compressed. Switching apps now
loads the next app's code on demand, so some switches cost more than before (for example /home to /files
55 KiB); that code no longer rides along on every cold load.

### Performance

Release build (thin LTO, 16 codegen units) of this tree on a shared 4-core machine that was loaded by other
builds the whole time, so single runs vary by 30 % or more. The "after" column is the mean of the
alternating A/B runs of the unchanged binary against the changed one (6 bench runs each, same database
layout, same data directory type).

| Measure | Baseline (98d59ba) | After |
| --- | ---: | ---: |
| `cargo xtask bench` upload, 512 MB | 842 MB/s | 1273 MB/s |
| `cargo xtask bench` download, 512 MB | 2730 MB/s | 3735 MB/s |
| `/files` median response | 8.2 / 6.5 ms | 8.0 / 7.2 ms |
| `/home` median response | 5.4 / 7.2 ms | 4.8 / 5.4 ms |
| `/files/folders/{id}` with 2000 entries | 11.2 / 12.9 ms | 9.8 / 10.0 ms |
| same, `limit=2000` | 14.5 / 16.0 ms | 14.2 / 13.8 ms |
| server RSS after the bench (peak) | 127 to 157 MB | 109 to 119 MB |
| 600 stalled downloads, server RSS | not measured | 195 MB over idle |
| 600 stalled uploads, server RSS | not measured | 35 MB over idle |
| `server/tests/stall.rs`, 1200 stalled transfers | 1061 to 1623 MB (fails, cap 900) | passes 3 of 3 |

Holding the budget permit while hyper holds the bytes alone left 650 MB (downloads) and 410 MB (uploads)
over idle, because mimalloc backs allocations made on many blocking threads and 512 KiB buffers with
transparent huge pages. Allocating read buffers on the async workers and not pre-allocating upload
buffers before the first full chunk removed that.

Fat LTO with one codegen unit gave the same bench numbers within noise (upload 1240, download 3200 MB/s)
and doubled the build time, so the release profile stays at thin LTO.

## Decisions

- 2026-12-16: data loading uses Inertia's own features (props, partial reloads, deferred, merge and
  prefetch), not TanStack Query. The hand-built server-state cache in `http/resource.ts` and the stores
  that hold server data go. `@tanstack/react-virtual` stays for long lists.
- 2026-12-16: the visual direction is a strict, dense professional tool instead of the rounded Google
  Material 3 look: radii of 4 to 8 px, neutral surfaces with thin dividers, 40 px rows and fields, one
  accent colour, monochrome app icons, no illustrations. The rule in `AGENTS.md` says so.
- 2026-12-16: presentations stay. The PPTX reading and writing in `crates/office` is kept; the dead web
  placeholder for slides goes, and a real presentation editor is built later on the shared `ui/` blocks.
  The kept stack does not count against the code goal.

## Owner decisions (2026-12-16, second round)

- The frontend moves from MUI to shadcn/ui (Radix, Tailwind 4, lucide-react), the stack of Laravel's React starter kit. The style is Linear/Notion: neutral surfaces, 32 px controls, 36 px rows, and colour only as a signal on status, type, priority, labels, avatars and app icons.
- Everything ships in one pull request: the UI rewrite of every app, the cleanup, and the open features (Chat app, mail interface with domains, DKIM and DNS, Matrix push and media, wiki attachments and export, the projects gaps, search per docs/search.md).
- Permissions are managed in one admin dashboard for all apps, with clear explanations, roles and policy rules (IAM), not in per-app settings. Who may set wiki page restrictions follows from those rules.
- Code that only tests used (mail domain administration, Matrix push and media) stays and gets its interface.
