# Search: one box for everything

Design only, 2026-12-16. Asked for by the owner: one search that finds files and their content (office documents, PDFs), wiki pages, project issues, mail, chat (unencrypted rooms), calendar events, contacts and people; unbelievably fast, scaling, with meaning-based search. No production code is written here. The indexers come after wiki, projects, mail and chat exist; this file is what they build against.

Marks: **[V]** verified by reading a source or running something in this session, **[A]** assumption or knowledge not re-checked now. Benchmark scripts and raw output live outside the repo in `/tmp/claude-0/s/946764347849/scratchpad/search-bench/`.

## 0. Decision in ten lines

1. **PostgreSQL only by default**: `tsvector` (German and English) for words, `pg_trgm` for prefix, substring and typos, `pgvector` HNSW for meaning, fused by reciprocal rank (RRF). No second datastore, no sync drift, backup and restore are the existing ones.
2. **One chunk table in `crates/core`**, all SQL there. Text and vector rows are immutable; permissions are not stored per chunk but resolved at query time (see 4).
3. **Permissions twice**: the index pre-filters by container ("locators") the person can reach, then the owning domain re-verifies every hit before a title or snippet is read. A stale index can only miss results, never leak.
4. **Embeddings**: `granite-embedding-97m-multilingual-r2` (Apache-2.0, 384 dimensions, German and English) as the default, run through ONNX Runtime in an optional `embed` service container; optional upgrade to the 311M model (768 dimensions, truncated to 384) or an admin-configured OpenAI-compatible endpoint (with a privacy consent). Vectors stored as `halfvec(384)`.
5. **Hybrid in two lanes**: words and meaning run as parallel queries, fused in Rust; a cross-encoder reranker on the top 30 is optional and off by default.
6. **Indexing by a transactional outbox** written in the same transaction as the domain change; workers claim with `FOR UPDATE SKIP LOCKED`; text and permission changes are searchable within seconds, vectors within minutes; embeddings are cached by content hash and model version.
7. **The framework's `search` feature is not used for the index** (it is model-bound, key-only, single-type, English-only full text, scalar filters, global embedder), see 2. Its RRF formula equals ours; its `Vector` type and the HNSW migration helper are the only overlap.
8. **Scale-out** in this order: `halfvec` and partial indexes, search on a read replica with verification on the primary, hash partitions of `chunk` with fan-out, an optional external engine behind one trait. Tantivy per replica is rejected as a default.
9. **Interface**: one box in the suite header, instant results while typing from titles (p95 below 10 ms in the database), grouped by type with keyboard navigation; full page with facets; operators like `von:anna typ:ticket letzte woche`; optional "Fragen" with citations through an admin-configured LLM, fed only verified chunks.
10. **Cost**: 1M chunks take about 5.1 GB on disk with `vector(384)` (measured) and about 3.5 GB with `halfvec` (derived); embedding them costs about 4 to 8 hours on four cores. Embedding, not querying, is the expensive part, so it is lazy, rate-limited and optional.

## 1. What exists today [V]

| Piece | State |
| --- | --- |
| `GET /search` | `crates/api/routes.toml` line 140: `SearchAnswer { files: FileEntry[], people: Person[], events: CalendarSearchHit[], late: string[] }`, `?q=&limit=` (at most 10 per part). Handler `server/src/http/handlers/global_search.rs` runs the three parts in parallel, each with a 400 ms timeout; a part that is slow or fails is empty and named in `late`. Caller: the start page (docs/home.md). |
| Files | `crates/core/src/files/sql/search.sql`: case-insensitive substring `LIKE` on the file name (`lower(name COLLATE "und-x-icu") LIKE`), at most 2,000 candidates ordered by mtime, then the recursive share/trash check. GIN trigram index `nodes_search (owner_id, lower(name) gin_trgm_ops)` (migration 0005). Names only, never content. |
| People | `crates/core/src/users.rs::list`: `strpos(lower(concat_ws(' ', username, display_name, email)), lower($1)) > 0`, a sequential scan, ordered by name. Fine for hundreds of users, not for ten thousand. |
| Events | `crates/core/src/calendar/search.rs`: loads candidate objects and filters in Rust (`to_lowercase().contains`), limit 2,000 candidates, 50 hits. `dav_objects.search_text` has a trigram GIN (migration 0400) but this path does not use it. |
| `pg_trgm` | Enabled in migration 0001; used by the two GIN indexes above only. No `tsvector`, no `unaccent`, no pgvector anywhere. |
| File content | **Not extracted.** `crates/render` renders PDF pages and text to thumbnails with `hayro` (a renderer, not a text extractor) in a landlock and rlimit sandbox. `crates/office` parses DOCX, XLSX and PPTX into models and runs untrusted files in the sandboxed child `acloud-office`; there is no plain-text export command yet. Plain text, Markdown and code are read as bytes. |
| Jobs | `crates/core/src/jobs.rs` is only `pg_advisory_xact_lock` ("run this sweep once across replicas"). It is not a queue. The app has `QUEUE_CONNECTION=sync` in `server/src/app.rs` and uses framework ticks (`with_ticks`) and console commands (`console/serve.rs`, `console/sweep.rs`). |
| Core and the framework | `crates/core` has no `laravel` dependency [V, Cargo.toml], does its SQL with sqlx and has no framework models, so model events never fire for its writes. |
| Blobs | `crates/core/src/blobs.rs` stores content-addressed (`hash`) [V]: the content hash is a ready key for extraction and embedding caches. |

Consequence: there is no shared search substrate. Each type has its own ad hoc scan, none scales past some thousands of rows per person, and nothing reads content.

## 2. Framework first: `laravel-rust` 0.3.0 `search` [V]

Read: `docs/search.md` in full, and the source of `laravel-rust-search-0.3.0` (`engine.rs`, `semantic.rs`, `sync.rs`, `filter.rs`, `index.rs`, `config.rs`) plus the SQL builder in `laravel-rust-database-0.3.0`.

What it offers: model-bound search (`#[model(searchable)]`, `Post::search(q)`), engines `database`, Meilisearch, Typesense, Turbopuffer, `discard`, custom engines through `trait Engine { upsert, delete, search, flush, sync_index, delete_index }`, semantic and hybrid search (`.semantic()`, `.hybrid().weights(..)`, weighted RRF with constant 60 and 1,000 fused keys in `semantic.rs`), an embedder registered with `app.search().embed_with(|texts| ..)` called in batches of 100, sync after model events and `search::sync`, queued syncs with 5 s debounce and a cache lock per row.

What we take: nothing of the index. We take the ideas that match ours: RRF with k = 60 (same formula as 5 below), debounce-then-read-current-state sync (a late or repeated job still leaves the index right: `sync.rs` header), `search:import`-style full re-embedding after a model change, `Vector` as the type of vectors and the `vector_index` helper (cosine HNSW) in the schema builder.

Where it cannot do what we need, with evidence:

| Need | Framework | Evidence |
| --- | --- | --- |
| One query across types | One index per model; a search returns keys of one model | `Engine::search(&self, index, search) -> Hits` with `keys: Vec<Json>`; `Search` has no type dimension |
| Permission filter | Filters are `Eq, Ne, Lt, Le, Gt, Ge, In, NotIn` on one scalar field; no OR across fields, no array overlap, "Compound conditions are not supported on search queries"; the only OR is a raw engine `filter` string that replaces all generated filters (docs: "Engine options") | `filter.rs` `Operator`; docs |
| Our writes fire its sync | Sync hooks `Created`, `Updated`, `Deleted` of framework models; our core writes with sqlx, uses no models | `sync.rs` imports `crate::model::{Created, Updated, Deleted}`; core has no `laravel` dependency |
| Chunking | One document per row, one embedding per row; `embedding_input()` returns one string; Meilisearch embeds only the first 400 bytes | docs "Customizing the embedded text", "Meilisearch" |
| German stemming | The `database` engine calls `db::search(fields, terms)` without a language; the builder defaults to `english`; no `language` appears anywhere in the search crate | `engine.rs` `database::query`, `builder/compile.rs:1588`, grep `language` in the search crate: no hit |
| Snippets and scores | Returns models by key; only external engines can expose raw JSON through `raw()`; the `database` engine fails on `options` or `raw` | docs "Engine options" |
| Vector index choice | `vector_index` is cosine HNSW on `vector`; no `halfvec`, no partial index, no `ef_search` or iterative scan setting | `schema/compile.rs:537` |
| Transactional outbox | Sync runs after commit, errors are reported but do not fail the write; a crash between commit and sync loses the update until `search:import` | docs "Keeping the index in sync" |
| Embedder | One global function `Vec<String> -> Vec<Vector>`, one dimension per model struct | `semantic.rs` `embed()` |

Conclusion: a bypass of the framework's search is justified and needs an allowlist entry in `cargo xtask verify` with this table as the reason (AGENTS.md rule 3). What stays framework: routes, `#[laravel::query]` for `?q=`, Inertia page props, ticks and console commands for workers, validation, rate limits. A custom `Engine` would not help: it would still be per model and key-only.

## 3. Options compared

Measured numbers are in 6; unmarked-as-[A] statements for the other options are from knowledge, not measured here (no Tantivy or Meilisearch was installed in this session).

| | (a) PostgreSQL only | (b) Tantivy embedded | (c) Meilisearch, Typesense, OpenSearch |
| --- | --- | --- | --- |
| Words, ranking | `ts_rank_cd`, no BM25 (BM25 only via extensions) | BM25, built-in German and English stemmers [A] | BM25-like, typo tolerance built in [A] |
| Prefix, typos | `pg_trgm` and prefix `tsquery`: p95 below 26 ms at 300k titles [V] | Levenshtein automata, fast [A] | Best out of the box [A] |
| Vectors | pgvector HNSW, same transaction and ACL as text [V] | none in the crate [A] | Meilisearch and Typesense have them; OpenSearch has kNN [A] |
| Permission pre-filter | SQL predicates, same planner | fast-field filter, but ACL copied into the index and kept in sync | copied into the index; Meilisearch filter strings with huge OR lists degrade [A] |
| Consistency | One transaction, one backup, one restore | Second source of truth per replica, rebuild on loss, replicas diverge | Second source of truth, async, own backup |
| Footprint | Already deployed | In-process memory map; segment sync between replicas is ours | Separate container, 0.5 to several GB RAM, own upgrades |
| Scale ceiling | One node: tens of millions of chunks with `halfvec` (see 6); then partitions | High per node; replication is ours | High; clustering is the vendor's (Meilisearch sharding is not free software [A]) |
| Licence | PostgreSQL, pgvector (PostgreSQL licence) | MIT [V crates.io] | Meilisearch MIT with enterprise parts, Typesense GPL-3.0, OpenSearch Apache-2.0 [A] |

Extensions inside PostgreSQL, not recommended as default:

- **ParadeDB `pg_search`** (BM25 with top-k pushdown): AGPL-3.0, enterprise version commercial [V search result, pgxn]. a.cloud is AGPL-3.0-or-later, so the licence is compatible, but it adds an extension to the database image, is moving fast (0.2x series) and is the only part that would give true BM25. Revisit if `ts_rank_cd` quality is judged too weak.
- **`pg_textsearch` v1.0** (Tiger Data, PostgreSQL licence, BM25) announced on postgresql.org [V]; I could not read its feature list (supported versions, language configs). Candidate to evaluate before `pg_search`.
- **VectorChord**: dual AGPL-3.0 and Elastic License v2 [V search]; it targets very large vector sets; not needed below about 50M vectors per node.

**Recommendation**: (a) by default, with the scale-out path in 9. (c) stays an optional backend behind one Rust trait in `crates/core` only if measurement at a real installation demands it; (b) is rejected as default because it doubles the permission and consistency problem for a latency gain we do not need (the database already answers prefix in 3 ms p50).

Hard requirement found by measurement: **pgvector 0.8.0 or later** (iterative index scans). Ubuntu 24.04 `apt` offers 0.6.0 [V `apt-cache policy`], which returns too few rows with a filter (see 6.2). The database image in `deploy` must ship pgvector 0.8 or newer (I built v0.8.1 from source here).

## 4. Permissions: the hard part

### 4.1 Principles

1. **Never reveal a title or snippet one may not see.** Title, path, snippet and sender are read only for hits the owning domain has confirmed.
2. **The index is a filter for speed; the domain is the authority.** Pre-filter in the database by locators (4.2), then call the domain's own check for the surviving top candidates. If the two disagree, the hit is dropped. Stale index data therefore costs recall, never safety.
3. **Fail closed on revocation.** Deleting, unsharing, leaving a room, removing a group member must hide results at once: verification covers this immediately (reads the live rights), the outbox then fixes the index within seconds.
4. **Counts and facets come from the pre-filtered set** and are labelled approximate; they can be stale by the indexing lag. They never include titles.
5. End-to-end encrypted rooms are **never indexed on the server**. Our server cannot read them; client-side search of the local copy is the only search there (docs/chat.md section 4).

### 4.2 Why not an ACL array on every chunk

I first built the obvious design, `acl int4[]` per chunk with GIN, and measured it [V]:

- Reading is excellent: the planner picks the right path alone (6.2).
- **Writing is not**: a share change that touches 10,000 chunks took **40 s** (4 ms per chunk), unshare **36 s**. An `UPDATE` of an indexed column cannot be a HOT update, so each chunk is rewritten (row with text, `tsv` and vector) and re-inserted into every index including HNSW.

So permissions must not live in rows that carry vectors. Design:

- Every chunk carries immutable **locators**: `bigint[]`, each `(kind << 56) | container_id`, naming the places it lives: for a file the ids of the folders on its path (plus the owner home); for a wiki page its space; for an issue its project; for a mail message its mailbox; for a chat event its room; for a calendar object its collection; for a contact its address book. A GIN index serves `locators && $granted`.
- The query carries `$granted`: the containers the person can reach **right now**, resolved by each domain from live rights at request time (files: the existing `my_shares` and `grant_bits` SQL in `files/sql/search.sql`; wiki: spaces of membership; projects: memberships; mail: own mailboxes and shared mailboxes; chat: joined rooms; calendar and contacts: owned and shared collections; team folders and groups resolve to folders and members here).
- Therefore **share, unshare, group membership and team-folder changes need no reindexing at all**: they change what `$granted` returns. Only a move of a file or folder between containers rewrites the locators of its chunks (rare, bounded by the moved subtree, done by the outbox).
- A size sanity check: a person in 3,000 chat rooms sends a 3,000-element array; that is fine. Above a few tens of thousands the domain returns the complement shape (own plus public) and the verification step does the rest [A].
- **Exceptions below container level** (wiki page restrictions, private issues, private calendar events, files with their own link share) are indexed with a document locator `(kind, doc_id)` instead of the container locator, and found only through `$granted_docs` (the person's explicit document grants, small by nature). Changing a restriction rewrites that one document's chunks. Public and link markers: organisation-wide content carries the locator `ORG` which every signed-in person is granted; link shares are never searchable by the link holder (a link is not a person).

Measured filter cost with a container stand-in (`owner = ANY(k ids)`), same table: see 6.2; it equals the array design at query time and removes the write cost.

### 4.3 Per-type rules

| Type | Container (locator) | Resolved by | Special rules |
| --- | --- | --- | --- |
| Files | owner home and each ancestor folder | existing `grants` CTE (`crates/core/src/files`) | trashed hidden at once (verify), versions not indexed, files in team folders follow its rights; mounts follow `is_mount` logic |
| Wiki | space | space membership | restrictions inherited from parent page (document locator while restricted) [A, other agent is building it] |
| Projects | project | project membership | private issues as document locators [A] |
| Mail | mailbox | owner, plus members of a shared mailbox | per person: never another user's folder; Spam, Trash and Drafts are not indexed in v1; Bcc visible only in the sender's mailbox |
| Chat | room | joined rooms only (not invited), unencrypted only | `m.room.history_visibility = joined` means events before the person joined stay hidden: verify compares the event position with the person's join position; a room that becomes encrypted is **purged from the index** the moment `m.room.encryption` is seen, and the outbox never accepts events of encrypted rooms |
| Calendar | collection | owner and sharing roles | events masked or private for the viewer (`calendar/mask.rs`) are indexed as "busy" only or not at all: the indexer stores only the fields the strictest viewer may see in the title and puts the rest under a document locator for the owner |
| Contacts | address book | owner and shared books | |
| People | the directory | everybody signed in, minus blocked and disabled | no vector; names by trigram; blocking per docs/chat.md applies |

### 4.4 Verification

`trait Visible { async fn verify(&self, who: i64, ids: &[i64]) -> Vec<(i64, Card)> }` per type in core: one SQL per type for the top candidates (at most 50 per type), returning title, path and the data the snippet needs only for allowed ids. Snippets (`ts_headline`) are computed after verification, from the chunk text. Cost measured: `ts_headline` for 20 hits adds under 1 ms p50 [V]. The verify SQL reuses the domain's own authorization (no second copy of the rules).

### 4.5 Tests that must exist

1. Oracle test: a generated world (users, groups, nested folders, shares, team folders, wiki restrictions, projects, mailboxes, rooms, private events); for every user and every query of a fixed set, **hits are a subset of what the domain oracle allows**; with the index deliberately stale (permission change applied, worker not run) the subset still holds.
2. Canary test: documents contain a unique string; for all users without access, no endpoint (`/search` all modes, suggestions, "Fragen" context, errors, facets, logs) contains the canary or the hidden title.
3. Revocation: unshare, leave room, remove group member, trash, delete account: hit disappears in the very next request without a worker running.
4. E2EE: events of an encrypted room never reach the outbox; a room switching to encrypted loses all its chunks.
5. Two replicas, two workers: no chunk is indexed twice, none lost (kill a worker mid-batch).
6. Property test on the operator parser: no operator can widen scope (for example `in:` or `von:` only narrows).

## 5. Query path

```
q  -> parse operators (von:, typ:, in:, vor:, nach:, "phrases", -word, dates)
   -> grants: per type, in parallel, from the domains (4.2)
   -> lanes in parallel (each its own query on the pool):
        T  titles, names, subjects: prefix tsquery + trigram, typo tolerant
        W  body words: tsvector German and English, capped candidates, ts_rank_cd
        V  meaning: halfvec HNSW (query embedded by the embed service, 100 ms budget, else skipped)
   -> RRF fusion in Rust (k = 60, weights T 1.5, W 1.0, V 1.0), group by document, best chunk per document
   -> verify top 50 per type (4.4), then snippets
   -> optional cross-encoder on the top 30
```

Decisions with evidence:

- **Language**: each chunk is indexed with the configuration of its detected language (`german` or `english`; others fall back to `simple`), stored as `lang`. A query is built as `websearch_to_tsquery('german', q) || websearch_to_tsquery('english', q)`; this handled mixed German and English content in the benchmark [V]. PostgreSQL ships `german`, `english`, French, Spanish and other Snowball configurations [V `pg_ts_config`] and `unaccent` is available [V]. German compounds (`Rechnungsnummer`) are not split by Snowball; the title lane covers them by trigram, and `unaccent` plus a dictionary of compounds is a later refinement.
- **Capping the word lane**: ranking all matches of a very common word is the only pathological query (p95 529 ms, p99 1,008 ms). Taking at most 2,000 candidates before ranking brought p99 to 100 ms and left mid-frequency queries unchanged [V]. Very common words carry no information anyway; the cap is part of the query, not a setting.
- **Fusion in Rust, not in SQL**: fusing in one SQL ran the lanes sequentially (hybrid p50 77 ms); as parallel queries the cost is that of the slowest lane (kNN with limit 50: 58 ms, words: 19 ms) [V]. The framework's RRF (`semantic.rs`) is the same formula.
- **Meaning lane cutoff**: the nearest neighbours of a query are returned only when their cosine distance is below 0.85 (similarity above 0.15). Without it the lane always filled its quota with whatever was closest, so a search for "cat food" also listed an empty "Home" page. 0.15 removes unrelated text and keeps weak paraphrases; it is to be checked against the chosen production model before it is raised.
- **Instant mode** (while typing) runs lane T only plus a cached "recent items" list, never W or V: no embedding, no ranking of bodies. Target p95 below 40 ms end to end on the server.
- **Reranker** (optional): a multilingual cross-encoder (for example `bge-reranker-v2-m3`, MIT, 568M parameters [A, model card not read]) on the top 30 costs hundreds of milliseconds on CPU [A]; off by default, on in the full results page only when the admin enables it. Not measured.

## 6. Measurements

### 6.1 Setup [V]

- Machine: 4 vCPU Intel Xeon 2.3 GHz (AVX-512, VNNI), 16 GB RAM, shared with other agents. **Load average was 3 to 22 during the runs; every latency below is pessimistic and noisy.** PostgreSQL 16.15 with default `shared_buffers = 128MB`, `work_mem = 4MB` (not tuned; the 12 GB of OS cache held the data), pgvector 0.8.1 built from source (apt has 0.6.0), database `searchbench`, dropped at the end.
- Corpus: **1,000,000 chunks**. 9,489 are real text of public-domain books from Project Gutenberg (17 books; German: Faust, Die Verwandlung, Effi Briest, Kabale und Liebe, Werther, Zarathustra, Buddenbrooks, a Kunstdenkmäler handbook; English: Pride and Prejudice, Moby Dick, Alice, Frankenstein, Sherlock Holmes, Dracula, A Tale of Two Cities, Great Expectations, Gambler's World), cut at paragraph boundaries into chunks of about 700 characters. The rest are synthetic chunks of 50 to 110 words drawn from the real word frequencies of those books (50 percent German, 50 percent English), so posting lists have realistic sizes; they are not meaningful text. 542 MB of text, 270k distinct ACL sets.
- Vectors: **synthetic**, 384 dimensions, 3,000 Gaussian clusters, normalised; the first 200k are what the quantisation test used. Recall figures therefore show the index and filter behaviour, not model quality.
- Permissions: 10,000 users, 500 groups, 5 groups per person; 70 percent private chunks, 22 percent shared with 1 to 4 people and a group, 3 percent group only, 5 percent organisation-wide. A person sees about 146 chunks of their own (0.015 percent) or about 52,000 with the organisation-wide part (5 percent).
- Method: one connection, prepared parameters, 20 warm-up and 200 timed queries with random users and terms, client-side time including the round trip on localhost.
- Titles: a separate table of 300,000 synthetic titles with trigram, prefix `tsvector` and ACL GIN.

Sizes at 1M chunks: heap 1,332 MB plus TOAST 1,598 MB (text, `tsv`, `vector(384)`), `tsv` GIN 216 MB, primary key 22 MB, ACL GIN 12 MB, HNSW `vector(384)` (m=16, ef_construction=64) 1,953 MB, built in 351 s with three workers under load; partial HNSW on the 5 percent organisation-wide part 97 MB. On a 200k subset: HNSW `vector` 391 MB, `halfvec` 223 MB, bit-quantised 66 MB.

### 6.2 Results (milliseconds, p50 / p95 / p99)

Vectors with the permission filter (top 10, 384 dimensions, 1M chunks):

| Case | p50 | p95 | p99 | Note |
| --- | --- | --- | --- | --- |
| Broad scope (52k visible, 5 percent), iterative scan `relaxed_order`, ef 100 | 6.2 | 13.4 | 17.5 | recall@10 against exact: **0.90** (ef 40: 0.87, ef 200: 0.93 at 7.2 / 14.3 / 18.1) |
| Same, `strict_order`, ef 100 | 6.0 | 85 | 107 | recall 0.87: slower tail, no better |
| Same with iterative scan **off** (pgvector 0.6 behaviour) | 3.6 | 7.9 | 12 | returns **2.1 rows of 10**: broken |
| Personal scope (146 visible), planner | 2.5 | 7.3 | 8.7 | the planner chose GIN then exact distance: recall **1.00** [V `EXPLAIN`] |
| "ACL first, then exact" forced over the 52k rows | 599 | 752 | 775 | never do this for broad scopes |
| Scope = 5 containers (0.05 percent) | 38.8 | 55 | 109 | mid-selectivity valley |
| Scope = 50 containers (0.5 percent) | 86 | 127 | 146 | worst case measured |
| Scope = 150 containers (1.5 percent) | 27.5 | 52 | 63 | |
| Scope = 500 containers (5 percent) | 7.7 | 14.2 | 17.0 | |
| Org-wide lane: partial HNSW, no filter, top 50 | 4.9 | 12.7 | 13.8 | the broad case is cheapest as its own index |
| Personal and group lane, top 50 (about 3,000 rows exact) | 43.8 | 67 | 91 | scattered heap pages; fix below |

Reading: pgvector chooses well at both ends (tiny scope: exact; broad: HNSW with iterative scan). **The valley between 0.05 and 2 percent selectivity costs 30 to 90 ms** because the exact path touches thousands of scattered heap pages and the graph walk must skip many rows. Mitigations, in order: keep the organisation-wide part in its own partial HNSW (no filter, 5 ms); store vectors as `halfvec` (half the pages); give the database more `shared_buffers` (the test ran at 128 MB); cluster `chunk` by first locator so one person's chunks are neighbours (not measured, [A]). Target for hybrid is set with this valley in mind (7).

Quantisation (200k subset, unfiltered top 10, recall against exact): `vector` HNSW 0.999 at 4.2 / 6.8 / 10.6; `halfvec` HNSW **0.998** at 3.2 / 5.4 / 6.8 with 43 percent smaller index; 1-bit HNSW with exact rerank of 100 candidates 0.998 at 4.0 / 11.9 / 18.3 with an index 6 times smaller. Decision: `halfvec` from the start; the bit index plus rerank is the lever for 50M.

Words and titles:

| Case | p50 | p95 | p99 |
| --- | --- | --- | --- |
| Words, 1 mid-frequency term, full scope, uncapped | 16.1 | 41 | 259 |
| Words, 2 terms (AND) | 12.1 | 18.5 | 24 |
| Words, 1 very common term, uncapped | 12.3 | **529** | **1,008** |
| Words, very common term, **capped at 2,000 candidates** | 1.0 | 86 | 100 |
| Words, mid term, capped | 11.4 | 25.7 | 51.7 |
| Words, 2 mid terms, capped | 6.7 | 13.2 | 16.2 |
| Words, personal scope | 1.8 | 10.2 | 25.9 |
| Mid term plus `ts_headline` snippets for the top 20 | 16.8 | 42.8 | 264 |
| Titles (300k): prefix `abc:*` with ACL | 3.2 | 7.6 | 8.8 |
| Titles: substring through trigram GIN | 3.9 | 9.4 | 10.6 |
| Titles: typo tolerant (`word_similarity`, transposed letters) | 8.6 | 25.6 | 43.8 |
| Titles: typo tolerant, personal scope | 2.4 | 8.0 | 9.7 |

Hybrid: RRF in one SQL (words capped at 1,000 then top 50, kNN top 50): full scope **77 / 100 / 126**, personal scope 5.5 / 18 / 35. Parts alone: kNN limit 10 7.4 / 15.5 / 20, kNN limit 50 58 / 83 / 118, words top 50 19 / 34 / 84. Taking only the top 20 from the vector lane, and running lanes in parallel (5), brings broad-scope hybrid to roughly the slowest lane, about 30 to 60 ms [A, derived, not measured as one].

Concurrency (mixed load: 40 percent title prefix, 30 percent words, 30 percent kNN; 4 shared cores at load average 17 to 22): 4 clients 238 queries/s (p50 13, p95 41 ms), 8 clients 346 queries/s (p50 18.5, p95 54), 16 clients 397 queries/s (p50 33, p95 96, p99 132). Order of magnitude: a single 4-core node serves several hundred searches per second; 10,000 users at one search per user per ten seconds is 1,000 per second at peak, hence read replicas in 9 [A].

Writes (row with text, `tsv`, vector and two HNSW indexes): single-row insert 3.6 ms; 2,000-row `COPY` 25.8 s (13 ms per row; this test reinserted copies of existing vectors, which is the unfavourable case for HNSW); delete of 2,200 chunks 25 ms; ACL change 4 ms per chunk (4.2). Consequences: bulk backfill drops and rebuilds the HNSW indexes (351 s per million here) instead of inserting; steady state is a few hundred chunks per second per writer.

### 6.3 Embedding throughput on this CPU [V] (ONNX Runtime 1.32, Python `tokenizers`, chunks of about 700 characters, 156 to 218 tokens on average, batches of 16 sorted by length, load average 3 to 10)

| Model | Threads | Chunks/s | Tokens/s | Query of 4 to 5 tokens, p50 |
| --- | --- | --- | --- | --- |
| granite-97m-r2, float32 | 1 | 7.8 | 1,411 | 14.3 ms |
| granite-97m-r2, shipped `quint8_avx2` | 1 | 7.6 | 1,383 | 9.1 ms |
| granite-97m-r2, **dynamic INT8 quantised by me** | 1 | **16.5** | 2,983 | **2.7 ms** |
| granite-97m-r2, same | 4 | 34 | 6,151 | 3.5 ms |
| multilingual-e5-small, float32 | 1 | 9.5 | 1,478 | 14.1 ms |
| multilingual-e5-small, shipped `qint8_avx512_vnni` | 1 | 15.8 | 2,466 | 3.1 ms |
| multilingual-e5-small, same | 4 | 60 | 9,391 | 3.0 ms |
| granite-311m-r2, shipped `quint8_avx2` | 1 | 2.3 | 455 | 25.9 ms |

Reading: a query is embedded in about 3 ms with INT8, so interactive semantic search is affordable on CPU. Bulk embedding is the cost: at 16.5 chunks/s per core, **1M chunks need about 17 core-hours** (about 4 to 8 hours on four cores that are not shared), and 50M need about 35 core-days. The shipped `quint8_avx2` file gained nothing on this CPU; the INT8 I made myself did, because it uses the VNNI kernels. INT8 is lossy: cosine against float32 was 0.93 to 0.97 on six texts with mean pooling and 0.96 to 0.97 with CLS pooling [V, tiny sample]; this must be evaluated on retrieval quality (NDCG on our own German and English set) before INT8 is chosen, and **one index must never mix quantised and unquantised vectors**. Sanity: in a six-document micro set (German and English), all five queries, including German questions against English documents and the reverse, returned a correct document first with granite-97m in float32 and INT8. This is not a quality benchmark.

## 7. Targets for `docs/quality-targets.toml`

Hardware as in that file (4 cores, 2 GB for the server container) plus PostgreSQL beside it, 1M chunks, release build, warm cache, measured by an xtask-repeatable benchmark that generates its own corpus (same method as 6.1, no personal data):

```toml
[search]
instant_titles_p95_ms = 40
words_p95_ms = 100
hybrid_p95_ms = 200
query_embedding_p95_ms = 15
vector_recall_at_10_min = 0.9
text_searchable_after_write_p95_seconds = 5
vector_searchable_after_write_p95_seconds = 300
revoked_access_hidden_after_ms = 0
permission_leaks = 0
chunks_in_benchmark = 1000000
```

They are derived from 6.2 with headroom for the machine being a busy VM (measured p95: titles 8 to 26 ms, words capped 26 ms, hybrid 100 ms, query embedding 4.5 ms). `revoked_access_hidden_after_ms = 0` means "in the next request" and is proven by the verification test (4.5, test 3), not by timing.

## 8. Embeddings: models and runtime

### 8.1 Models (late 2026)

Sources: Hugging Face model API and model cards read today (licence, size, ONNX files), the Granite R2 card, the EmbeddingGemma card, the Qwen3-Embedding card; scores are the vendors' own and use different benchmarks and aggregations, so they are not comparable with each other.

| Model | Licence | Params | Dims (Matryoshka) | Context | Score as published | ONNX / CPU notes |
| --- | --- | --- | --- | --- | --- | --- |
| **granite-embedding-97m-multilingual-r2** (IBM, 2026) | Apache-2.0 | 97M | 384 | 32k | MTEB multilingual retrieval (18 tasks) **60.3**; avg of 5 retrieval benchmarks 52.2 | ONNX included; 52 languages with enhanced support incl. German; measured 16.5 chunks/s/core INT8 |
| granite-embedding-311m-multilingual-r2 | Apache-2.0 | 311M | 768 (512, 384, 256, 128) | 32k | MTEB multilingual retrieval **65.2**; truncated to 384: 63.8 | ONNX included; 2.3 chunks/s/core measured |
| multilingual-e5-small / base (Microsoft) | MIT | 118M / 278M | 384 / 768 | 512 | older generation; the R2 card reports that its predecessor of the same class (granite 278M R1) scores 52.2 | VNNI INT8 file shipped; 15.8 chunks/s/core measured for small; needs `query:` and `passage:` prefixes |
| Qwen3-Embedding-0.6B | Apache-2.0 | 596M | up to 1024, 32 to 1024 (MRL) | 32k | MTEB multilingual mean (task) **64.33**, English v2 70.70 | instruction-aware; heavy for CPU (about 6 times the 97M model), a GPU or fast CPU option |
| EmbeddingGemma-300m (Google) | **Gemma terms** (not OSI; login to accept; use restrictions and pass-on duties, I did not read the terms) | 303M | 768 (512, 256, 128) | 2k | MTEB multilingual v2 **61.15**, English v2 69.67; Q4/Q8 QAT variants | not default because of the licence; can be offered as an admin choice |
| BGE-M3 (BAAI) | MIT | 568M | 1024, dense plus sparse plus multi-vector | 8k | strong multilingual retrieval [A, not re-read] | ONNX exists; 6 times the cost of 97M |
| snowflake-arctic-embed-l-v2.0 | Apache-2.0 | 568M | 1024 (MRL) [A] | 8k [A] | [A] | ONNX int8 and q4 files exist [V file list] |
| nomic-embed-text-v2-moe | Apache-2.0 | 475M total [V] | 768 (MRL) [A] | 512 [A] | [A] | mixture of experts, no ONNX file in the repo [V] |
| jina-embeddings-v3 and v5 (text-small, nano) | **CC-BY-NC-4.0** [V] | 572M, 596M, 212M | | | | **excluded**: non-commercial |
| microsoft/harrier-oss-v1-0.6b, perplexity pplx-embed-v1-0.6b | MIT [V licence field] | 596M | | | newer (Mar and Jun 2026) [V dates]; an AACL 2026 audit says a Harrier model is in the global top half but collapses on some languages [V search summary] | not evaluated; candidates for the evaluation set |

**Decision**: default `granite-embedding-97m-multilingual-r2`: Apache-2.0, 97M parameters, native 384 dimensions (no truncation loss, small index), explicit German training, 32k context (we chunk at about 200 tokens anyway), ONNX released by the vendor, fastest per core in my measurement with INT8. Upgrade path for sites with spare CPU or a GPU: `granite-embedding-311m-multilingual-r2` with Matryoshka truncation to 384 (the card shows 63.8 against 65.2 at 768), same column shape, a re-embedding job. EmbeddingGemma and Qwen3 stay available as admin choices (the table of models is data, not code). All of this is gated by one **quality evaluation** before release: a German and English query set against our own chunk types (which we generate, no personal data), NDCG@10 per candidate, float32 against INT8.

Vector storage: `halfvec(384)` (recall 0.998 against float32 on the subset), cosine distance, vectors normalised. Quantisation levers: INT8 model weights (6.3); `halfvec` index (6.2); 1-bit index plus float rerank for 50M.

### 8.2 Runtime and where it runs

| Option | Facts | Verdict |
| --- | --- | --- |
| `ort` 2.0.0-rc.15 (ONNX Runtime bindings), MIT or Apache-2.0, 31M downloads [V crates.io] | still a release candidate; links the native `libonnxruntime` (VNNI INT8 kernels, which I measured) | **use**, isolated in the `embed` container |
| `fastembed` 7.8.2, Apache-2.0 [V] | wraps `ort` and `tokenizers`, offers a model list; our model must be added by hand anyway | use only if it saves code; read its source first (framework rule 2) |
| `candle` 0.11.1 [V] | pure Rust, no native library, but no INT8 VNNI path for BERT-style encoders [A]; would be 2 times slower here | rejected for bulk work |
| Admin-configured OpenAI-compatible endpoint | zero local cost, no CPU needed | allowed, **default off** |

- **`embed` service** (docs/services.md): same image, own process `acloud embed:serve` (like `mail:serve`), private network, own key at pairing, endpoint `POST /embed {model, kind: "query"|"passage", texts[]}`; shows in Admin, Services with model, version, queue depth, chunks per second. A crash of the native library must not take down the web process, and the web image stays free of the ONNX library. The server calls it for queries with a 100 ms budget and **falls back to words and titles** when it is down (search never blocks on it, as for the parts of `GET /search` today).
- Models are baked into the image or mounted; nothing is downloaded at run time; no telemetry.
- **Privacy of the remote endpoint**: enabling it sends the text of every indexed chunk (files, wiki, issues, and, if allowed, mail and chat) to a third party. The admin page says exactly this, requires a deliberate confirmation, offers per-type switches with mail and chat off by default, writes an audit entry, and shows the endpoint host on the search settings page. A local OpenAI-compatible server (llama.cpp, Ollama, vLLM) is the privacy-preserving use of the same setting.
- Model changes are versioned (9, re-embedding); queries always use the model of the active generation.

## 9. Indexing

### 9.1 Outbox

All in `crates/core`, new module `search`. One migration, numbers to be reserved by the orchestrator (suggest 0500 to 0519 [A]).

```
search_outbox(
  id bigserial primary key, kind smallint, ref_id bigint, op smallint,
  lane smallint, attempts int, run_after bigint, claimed_by text, claimed_at bigint)
unique (kind, ref_id) where claimed_by is null
```

- A domain write calls `search::touch(&mut tx, Kind::File, id)` **inside its own transaction**: `INSERT ... ON CONFLICT (kind, ref_id) WHERE claimed_by IS NULL DO UPDATE SET run_after = least(...)` (coalescing; a burst of edits is one job; debounce 2 s for text edits as the framework does with 5 s).
- Two lanes: **fast** (delete, move, restriction change, title, text, locators; target p95 5 s) and **slow** (extract file content, embed). Deletes and revocations are always fast.
- Workers: `acloud search:work` (console command; or `ticks` in small installs) claim with `FOR UPDATE SKIP LOCKED LIMIT n`, wake on `LISTEN search_outbox` (the same pattern chat uses for sync, docs/chat.md section 2) and poll every second; any replica runs any number of workers. Retry with backoff, dead-letter after 10 tries visible in Admin. `Jobs::exclusive` (advisory lock) is kept for the single-leader tasks: backfill planning, model cut-over, orphan sweep.
- The worker re-reads current domain state when it runs and writes the index to match (idempotent; a late or repeated job is harmless, same principle as `sync.rs`).

### 9.2 Chunks, per type

| Type | Document, title | Chunks |
| --- | --- | --- |
| Files | name and path | text from extraction, about 200 tokens with 15 percent overlap, cut at headings and paragraphs (`text-splitter` 0.33, MIT [V crates.io]); max 2 MB of text and 2,000 chunks per file; names always indexed even when content is not |
| Wiki | page title and path | per section under its heading |
| Issues | key and title | title with description as chunk 1; every comment its own chunk; status, assignee, labels as filterable fields |
| Mail | subject, sender, date | per message: reply quotes and signatures stripped, HTML to text after sanitising; long messages split; attachments by the file path below |
| Chat | room name | sliding windows of up to 10 consecutive messages of one room within 10 minutes, not single messages (too short to embed); edits and redactions delete or replace |
| Calendar | title | one chunk: title, place, description, attendee names |
| Contacts | display name | one chunk: names, organisation, emails, notes |
| People | name | none; names and emails by trigram in the title lane only |

Every chunk's embedded text is prefixed with its title and path (`"Titel: … / Pfad: …\n"`) so short chunks keep their context [A, standard retrieval practice]; the stored and displayed text is without the prefix.

### 9.3 Extraction (new work outside core; owners below)

- Plain text, Markdown, code, CSV, JSON, ICS and vCard: read as UTF-8 with a size cap, in core.
- **DOCX, XLSX, PPTX**: add a command `acloud-office text` to the existing sandboxed child that walks the model the converter already builds (`docx`, `xlsx`, `pptx` modules) and prints plain text with headings, sheet names, cell text, slide text and speaker notes. Same limits and confinement as `open`.
- **PDF**: `crates/render` renders but cannot extract text [V]. Add text extraction in the same sandbox pattern (landlock plus rlimit, as render does), using `pdf-extract` 0.12 (MIT, on `lopdf`) or a `hayro`-based extractor [A, quality on German layout and ligatures to be tested]. Scanned PDFs and images (OCR) are out of scope for the first version; an optional OCR container is the later way.
- Cache extraction by blob hash (blobs are content-addressed [V]) and embeddings by `(model_id, sha256(chunk text))`: copies, versions that did not change a paragraph, and re-shares cost nothing. Version-only changes of a file reindex only changed chunks.
- Hostile input never runs in the server process: extraction is always the sandboxed child with timeout and memory limits.

### 9.4 Model change, backfill, backpressure

- Tables per embedding generation: `chunk_vec_<n>(chunk_id, locators, emb halfvec(d))` with its own HNSW (locators copied: they are immutable, so duplication is free of the write problem of 4.2). `search_model(id, name, dims, state)` holds `building`, `active`, `retired`. A new generation is built in the background from the cache and the chunk text; queries keep using the active one; the cut-over is one setting change under `Jobs::exclusive`; the retired table is dropped after a day.
- **Backfill**: on first enabling search, a planner job enqueues all documents of a type in id order into the slow lane in batches; fast lane for text first (a person gets word search within minutes), vectors later. Progress is shown in Admin ("Suche: 84 % Text, 12 % Bedeutung").
- **Backpressure**: slow-lane depth above a limit pauses enqueueing of backfill (not of live changes); the embed service accepts a bounded queue and answers 429; workers use a CPU budget (setting: cores for embedding, default half); a missing vector degrades a chunk to words-only, it does not hide it.
- **Replicas**: nothing is held in memory, any replica runs workers and queries; HNSW and GIN live in PostgreSQL.
- Deletes: removal of a document deletes its chunks and `chunk_vec` rows in the same fast-lane job; account deletion enqueues all of the person's containers; retention and legal hold (docs/mail.md step 6) must call the same deletion path.

### 9.5 Scale-out path [A, extrapolated from 6]

1M chunks: 2.9 GB table with TOAST, 0.22 GB words, 2.0 GB HNSW as `vector` (about 1.1 GB as `halfvec`, 6.2). 50M chunks, linearly: about 250 GB with `vector`, about 175 GB with `halfvec` (56 GB HNSW, 38 GB vectors, 100 GB text and words), and the hot part (HNSW plus vectors) wants 64 to 128 GB RAM on one node. Steps, each only when the previous one is measured insufficient:

1. `halfvec`, partial HNSW for the organisation-wide part, `shared_buffers` at a quarter of RAM, 1-bit index plus float rerank (index 6 times smaller).
2. Search on a streaming read replica; verification (4.4) always on the primary so replica lag can only miss new content, never show revoked content.
3. Hash partitioning of `chunk` and `chunk_vec` by first locator, fan-out of the lanes over partitions, merge in Rust (the lanes are already merged in Rust).
4. Embedding capacity: more `embed` containers (the work is embarrassingly parallel; 35 core-days for 50M), or the remote endpoint, or a GPU.
5. Only then an external engine behind a trait; the contract (locators in, verified ids out) does not change.

## 10. Interface

- **One search box in the suite header** on every product page (not on Home, which has its own larger one, docs/home.md): `/` focuses it, Esc clears. Material component from `server/resources/js/ui` (a search field plus popover; if no such component exists it is added there, not built locally).
- **Instant results** while typing, debounce 80 ms, after the second character: lane T only, grouped by type (Dateien, Seiten, Tickets, Mails, Chat, Termine, Kontakte, Personen), at most 3 per group, each row with icon, title, path or sender, date; up and down move through all rows across groups, Enter opens, Shift+Enter or "Alle Ergebnisse" opens the full page; recent searches and recent items when the box is empty. Typo tolerance comes from trigram `word_similarity` (6.2: p95 26 ms).
- **Full results page** (`GET /search/results`, Inertia): ranked list with snippets and highlights, facets on the left (type with counts, person, date range, container such as folder, space, project, mailbox), sort by relevance or date, infinite paging by cursor. Facet counts come from the pre-filtered index and say "ungefähr" (4.1).
- **Operators**: `von:anna` (from, owner, author, organiser), `an:`, `typ:ticket` (and German and English type names), `in:` (container by name), `vor:`/`nach:`/`am:` with dates and the fixed phrases `heute`, `gestern`, `diese Woche`, `letzte Woche`, `letzten Monat` (and English), `"exact phrase"`, `-word`. A small grammar in `crates/api`-independent core code, parsed server-side; the box shows recognised operators as chips; unknown `x:y` stays plain text. Operators only narrow the set (test 6 in 4.5).
- **"Fragen" mode** (toggle beside the box; off unless the admin configured an LLM): retrieve top 8 to 12 verified chunks (lanes W and V and verification as usual), send them as context to an admin-configured OpenAI-compatible chat endpoint with an instruction to answer only from the context and cite by number; stream the answer over SSE; each citation `[n]` opens the source at the chunk. Permission safety: the model only ever receives chunks that passed verification for this person; citation numbers outside the supplied set are dropped; the prompt treats chunk text as data (no tools, no links followed, no markdown images, so a poisoned document cannot exfiltrate); one audit entry per question with the ids sent; per-person rate limit; the admin page states plainly that the chunk text leaves the installation unless the endpoint is local, with the same per-type switches as for embeddings. If the LLM is down the page falls back to normal results.

## 11. Contract sketch: `GET /search` v2 (`crates/api` first)

Compatible step: keep the current fields for Home, add `groups`; after Home and the header box use `groups`, drop the old three fields.

```toml
"GET /search" = { output = "SearchAnswer; ?q=&mode=instant|full&kinds=file,wiki,issue,mail,chat,event,contact,person&limit=&cursor=&from=&to=&in=; instant: titles only", access = "session", caller = "header search box, start page" }
"GET /search/results" = { page = "search/Results", props = "query: SearchQuery, answer: SearchAnswer", access = "session" }
"POST /search/ask" = { input = "AskRequest { q, kinds }", output = "SSE stream of AskEvent: sources[], delta, done; 404 when no LLM is configured", access = "session" }
"GET /admin/search" = { page = "admin/Search", props = "settings: SearchSettings, progress: IndexProgress, services: EmbedStatus", access = "admin" }
```

```text
SearchKind  = file | wiki | issue | mail | chat | event | contact | person
SearchHit   { kind, id, title, path?, snippet?: { text, marks: [[start, end]] }, person?: Person,
              modifiedAt, score, open: string, extra?: tagged union per kind }
SearchGroup { kind, hits: SearchHit[], total: number, approximate: bool }
SearchAnswer{ groups: SearchGroup[], facets: { kinds, people, dates }, parsed: Chip[],
              correctedQuery?: string, semantic: bool, late: SearchKind[], tookMs: number,
              nextCursor?: string }
```

`late` keeps today's meaning: a lane or type that timed out is named and never blocks the rest. `semantic: false` tells the page that meaning search was unavailable (embed service down or disabled) so it can show that quietly.

## 12. Build plan

| Step | Content | Path / owner | Usable result |
| --- | --- | --- | --- |
| 0 | Decide the open questions below; ship pgvector 0.8 or later in the database image; add the allowlist entry for bypassing framework search | `deploy`, `xtask` | database can hold vectors |
| 1 | Contract: types and routes of 11, operator grammar types | `crates/api` | web and server agree |
| 2 | Tables `chunk`, `search_outbox`, `search_model`; `search::touch`, `search::claim`, lanes T and W with locators and verification trait `Visible`; `search:work`; Files, People and Events as the first indexers replacing the three ad hoc scans | `crates/core/src/search`, `server/src/console` | `GET /search` v2 for titles and file names, fast, same permission tests |
| 3 | Extraction: office text command, PDF text in a sandbox, text files; content search in files | `crates/office`, `crates/render` or a new `crates/extract` (owner decides, 9.3), core | words inside documents and PDFs |
| 4 | Header box with instant results, full page with facets and operators | `server/resources/js/ui`, `server/resources/js/features/search` | one box for everything that exists |
| 5 | Indexers for wiki, projects, mail, chat (unencrypted only, purge on encryption), each with its own container locators and `Visible` check; each lands with the feature that owns it | the owning agent, calling `search::touch` in its transactions | each new app searchable on day one |
| 6 | `embed` service and lane V, `halfvec` tables, backfill, evaluation set and model decision, Admin page and progress | new `acloud embed:serve`, core, admin page | meaning search, hybrid |
| 7 | "Fragen" with citations; optional reranker | server, `crates/api` | answers with sources |
| 8 | Scale-out measures only when targets fail at a real size | core, `deploy` | |

Tests per step: oracle, canary, revocation and encryption tests (4.5) in step 2 and again in each indexer of step 5; the latency benchmark (targets in 7) as an xtask bench from step 2 on; every user-visible feature gets its entry in `docs/feature-map.toml` with the test that proves it; Nextcloud clients' own search (`crates/dav/src/search.rs`, DAV SEARCH) is separate and untouched [A, not re-read].

## 13. Owner decisions (2026-12-16)

All recommendations taken:

1. Meaning search is off by default. The admin switches on the local `embed` container.
2. Remote embeddings and "Fragen" need an explicit admin confirmation. Mail and chat stay excluded by default.
3. `deploy` requires pgvector 0.8 or later.
4. PDF and Office text extraction lives in a new crate `crates/extract`.
5. No extension beyond the default. BM25 extensions are evaluated only if quality is insufficient.
6. EmbeddingGemma is not offered.
7. Drafts, Spam and Trash are not indexed in the first version. Shared mailboxes are searched by their members.
8. Chat honours `history_visibility = joined` strictly.
9. Migrations 0500 to 0519 are reserved for search.

## 14. What was not done

Tantivy, Meilisearch and Typesense were not installed or measured; their rows in 3 are knowledge. No cross-encoder was tested. Embedding quality (NDCG) was not measured, only throughput and a six-document sanity check; vector recall figures use synthetic vectors. The 50M figures are linear extrapolation. The wiki, project, mail and chat specifics in 4.3 follow the briefs and docs, not code that does not exist yet. Throughput and latency numbers come from a four-core machine shared with other builds and are pessimistic and noisy.

## 15. Built so far (backend, 2026-12-16)

| Part | Where | Notes |
| --- | --- | --- |
| Tables, configurations, outbox, triggers | `crates/core/migrations/0510_search_index.sql`, `0754_search_triggers.sql` | Text search configurations `search_german`, `search_english` and `search_simple` with `unaccent`; tables `search_doc`, `search_chunk`, `search_outbox`, `search_extract_cache`, `search_embedding_cache`. The triggers for files, calendar objects and contacts are in 0510. The triggers for wiki and projects must come after the tables of 0700 and 0750, so they are in 0754: the range 0500 to 0519 cannot hold them, and 0500 and 0501 are the mail migrations. |
| Vector tables | `0511_search_vectors.sql` | `search_chunk_vec` with `halfvec(384)` and HNSW only when pgvector 0.8 or later is available; otherwise skipped with a notice and the vector lane stays off. |
| Outbox | `crates/core/src/search/outbox.rs` | `search_touch` runs inside the domain transaction through triggers, so DAV, web and any later writer are covered; `search::touch` is the same call for domains that write without these tables (mail, chat). Coalescing per `(kind, ref_id, lane)`, claim with `FOR UPDATE SKIP LOCKED`, backoff, dead letters after 10 tries, stale claims released after 5 minutes. |
| Indexers | `index_files.rs`, `index_wiki.rs`, `index_issues.rs`, `index_dav.rs` | Re-read the domain state when they run (idempotent). Files index the name at once and the content in the slow lane, once per blob hash. |
| Query path | `query.rs`, `lanes.rs`, `fuse.rs`, `answer.rs`, `operators.rs` | Locator pre-filter, lanes titles, words, meaning and people in parallel with timeouts, RRF with k = 60, verification per type, snippets after verification. |
| Verification | `verify.rs` | Per type one SQL on the domain's own functions: `share_bits`, `node_is_reachable`, `wiki_page_role`, `project_role` and the calendar sharing roles. |
| Extraction | `crates/extract` | Sandboxed child `acloud-extract` for PDF, DOCX, XLSX and PPTX; plain text, code and data files are read in core. |
| Embeddings | `embed.rs` | `Embedder` trait, settings with an audited confirmation for remote endpoints, mail and chat excluded, cache by `(model, sha256)`. No ONNX service is built yet. |
| Worker | `server/src/console/search_work.rs` | The command `search:work` and a two-second tick in `serve`. |
| API | `crates/api/routes.toml` | `GET /search` (instant groups) and `GET /search/full` (facets, snippets, cursor). |

Added afterwards: mail and unencrypted chat indexers (`index_mail.rs`, `index_chat.rs`, migration `0755`; one document per chat message rather than windows of ten, edits applied, redactions removed, rooms purged on `m.room.encryption`), `crates/embed` (client for any OpenAI-compatible endpoint, and with the feature `onnx` the `acloud-embed` service on `fastembed`), `deploy/Dockerfile.db` (pgvector 0.8.1), `deploy/Dockerfile.embed`, `deploy/compose.embed.yml`, `deploy/embed.md`, the admin routes `GET` and `PUT /admin/search/settings`, and file hits that open the parent folder with `?select=<id>`.

Reranker (added): `Reranker` trait in core, `search.rerank.enabled` set by the administrator through `PUT /admin/search/settings` (`rerank`), the top 30 verified hits of a full search are reordered by a cross-encoder with a 1.5 s budget, and `reranked` in the answer says so. `acloud-embed` serves `POST /v1/rerank` when `RERANK_MODEL_DIR` holds a model (for example `bge-reranker-v2-m3` as ONNX, with `RERANK_ONNX_FILE`); no new dependency, the same `fastembed`. It was smoke-tested with a tiny generated model only. With a remote endpoint the hits' title, path and snippet leave the installation, so it follows the same confirmation and per-type switches as embeddings.

Benchmark (added): `cargo xtask search-bench [--chunks N]` runs `crates/core/tests/search_bench.rs` (ignored by default) on a generated corpus (Zipf words, 200 users, 100 shared folders, real `nodes` and `shares` so verification is included) and enforces the `[search]` targets once the corpus reaches `chunks_in_benchmark`. It measures instant titles and words; hybrid needs pgvector. This machine, release build: 100,000 chunks instant titles p95 19 ms, words p95 37 ms; debug build with 200,000 chunks 31 ms and 57 ms.

Not done: the web interface for search, "Fragen", windows of chat messages.
The vector tests in `crates/core/tests/search/vectors.rs` return early when pgvector 0.8 is missing; they have not run in the environment that wrote them.

## 16. Overnight additions

- Hit targets: `Hit.target` (file in its folder, issue by project key, mail thread in a mailbox of the person, chat room) is read only for verified hits; `GET /search/instant` is the titles-only endpoint with at most 3 hits per type.
- Backfill: `acloud search:backfill` queues all existing data in batches of 1,000 and waits while more than 5,000 jobs are pending; `search:work` or `serve` indexes them.
- Language checks: `crates/core/tests/search/language.rs`. German compounds are not split; `Zahlung` does find `Zahlungen` by stem, `nummer` finds `Rechnungsnummer` only through the title substring lane.
- CI (reverted on the base for now; to be retried after the main merge): the PostgreSQL service container is replaced by a step that builds `deploy/Dockerfile.db` with `--build-arg PGVECTOR_SHA256=<hash>` (the build now refuses to run without the tarball checksum) on the official image from `public.ecr.aws/docker/library/postgres:17-alpine`. The earlier text: replaced by a step that builds `deploy/Dockerfile.db` on the official image from `public.ecr.aws/docker/library/postgres:17-alpine` and adds pgvector 0.8.1 from the GitHub release tarball, so no Docker Hub image is needed and the vector tests run in CI. Not run here (no Docker daemon): if the tarball download or the build fails in CI, the fallback is to skip the vector tests there and run them locally, because they return early without the extension.

## 17. App search boxes

| App | Own box | Platform search |
| --- | --- | --- |
| Files | name suggestions and `/files/search` (file names) | Shift+Enter opens `/search/results?kinds=file` |
| Wiki | `/wiki/search` with space, label, author and date filters | Shift+Enter, `kinds=wiki` |
| Mail | IMAP-style folder search | Shift+Enter, `kinds=mail` |
| Contacts | live list filter | Shift+Enter, `kinds=contact` |
| Projects | issue query language (fields, operators, sorting) | not deep-linked: the query language cannot be expressed as platform operators; issues are found in the platform search by key and text |
| Chat | per-room search panel | not deep-linked: room scope |
