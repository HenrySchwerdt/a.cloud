# Meaning search: the embed container

Off by default. Word and title search work without it.

1. The database image must be built from `Dockerfile.db` (pgvector 0.8.1). Set `PGVECTOR_SHA256` in `deploy/.env` to the sha256 of `https://github.com/pgvector/pgvector/archive/refs/tags/v0.8.1.tar.gz` (`curl -fsSL <url> | sha256sum`) and the build verifies the download; when it is empty the build prints the computed hash (`pgvector sha256: ...`) and continues, so pin that value afterwards; `compose.yml` does this. After switching an existing installation to it, restart once so the migration can create the vector tables. A database without pgvector 0.8 or later keeps working and has no meaning search.
2. Put the model files of `granite-embedding-97m-multilingual-r2` (Apache-2.0) in `deploy/models/embed/`: `model.onnx`, `tokenizer.json`, `config.json`, `special_tokens_map.json`, `tokenizer_config.json`. Nothing is downloaded at run time.
3. Start with `docker compose -f compose.yml -f compose.embed.yml --profile embed up -d`.
4. As administrator open Search in the administration (or `PUT /admin/search/settings`) and switch meaning search on. Choose the local embedder, not a remote endpoint.

A remote OpenAI-compatible endpoint sends the text of every indexed chunk to that service. The administrator must confirm this explicitly, the confirmation is audited, and mail and chat stay excluded unless they are listed.

The service speaks `POST /v1/embeddings` with `{model, input, dimensions}`, answers 384 dimensions, 429 when its queue is full, and checks `EMBED_API_KEY` as a bearer token when set.
