# Home: the start page of the suite

Asked for by the owner on 2026-12-16: a start page in Google's style, really clean, everything important at a glance.

## Idea

A calm page called "Heute" / "Today", not a wall of tiles. It answers three questions: what is next, what do others want from me, where was I. Whatever has nothing to say is not shown. No numbers for their own sake, no widgets to configure in the first version.

## Content, top to bottom

1. Greeting with the date, and one search field over all services (files, people, events; later mail and documents).
2. Next: the events of today from the calendar with the current one marked, "in 12 minutes", place or link to join. After the last event of the day the first one of tomorrow. Two columns on wide screens: events left, "waiting for you" right.
3. Waiting for you: invitations to answer, files newly shared with me, security notices (new device), storage nearly full. Each with its one obvious action on the spot.
4. Continue: the files and documents I worked on last, with preview, at most eight.
5. The apps as a row with the owner's marks, only those that exist.

Administrators also see a single line when something needs them: backup older than a week, update available, storage nearly full. Nothing when all is well.

## Rules

- Home stands above all apps and belongs to none (owner, 2026-12-16: inside the Drive app it is "unclean"). No side navigation, no search or buttons of another app: only the a.cloud mark, the switcher and the avatar, then the centred page.
- There is exactly one start page. Files has none of its own and opens with "Meine Dateien"; its suggestions live on Home.
- Header (owner, 2026-12-16): product pages show the mark and name of the product (Dateien, Kalender, Admin, Konto), never a.cloud. The a.cloud mark is for Home and pages without a product. The product mark leads to the start of the product, Home is the first entry of the switcher. Favicon and tab title follow the product.
- Home is the first entry of the switcher and the target of `/` after signing in. People can choose Files as their start page in their settings.
- One request: Inertia props from `GET /home`, all parts read in parallel in core, slow or failing parts never block the others. Target: below 50 ms on the server for a person with 10,000 files and 1,000 events.
- Each service delivers its part through one small contract in `crates/api`, so mail and others join later without touching the page.
- Only what the person may see. Nothing is fetched from foreign servers.
- Phone first at 390 px: one column, next event on top.
- An empty new account gets a friendly start instead: upload files, connect the phone, create an event.
