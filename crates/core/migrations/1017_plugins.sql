CREATE TABLE IF NOT EXISTS plugin_registries (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    public_key_ed25519 TEXT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    etag TEXT NOT NULL DEFAULT '',
    cached_index_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    synced_at BIGINT
);

CREATE TABLE IF NOT EXISTS plugins (
    id TEXT PRIMARY KEY,
    version TEXT NOT NULL,
    source_registry_id TEXT REFERENCES plugin_registries(id) ON DELETE SET NULL,
    runtime TEXT NOT NULL CHECK (runtime IN ('wasm', 'http', 'builtin')),
    manifest_json JSONB NOT NULL,
    package_blob_hash TEXT NOT NULL DEFAULT '',
    package_sha256 TEXT NOT NULL DEFAULT '',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'error')),
    last_error TEXT,
    installed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    installed_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS plugin_grants (
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    scope TEXT NOT NULL,
    resource TEXT NOT NULL DEFAULT '*',
    granted_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    granted_at BIGINT NOT NULL,
    PRIMARY KEY (plugin_id, scope, resource)
);

CREATE TABLE IF NOT EXISTS plugin_configs (
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    scope_kind TEXT NOT NULL CHECK (scope_kind IN ('instance', 'project', 'folder', 'user')),
    scope_id TEXT NOT NULL DEFAULT '',
    key TEXT NOT NULL,
    value_ciphertext TEXT NOT NULL,
    is_secret BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (plugin_id, scope_kind, scope_id, key)
);

CREATE TABLE IF NOT EXISTS plugin_kv (
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    namespace TEXT NOT NULL DEFAULT 'default',
    key TEXT NOT NULL,
    value_json JSONB NOT NULL,
    expires_at BIGINT,
    PRIMARY KEY (plugin_id, namespace, key)
);

CREATE INDEX IF NOT EXISTS plugin_kv_expires_idx
    ON plugin_kv (expires_at) WHERE expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS plugin_collections (
    id BIGSERIAL PRIMARY KEY,
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    collection TEXT NOT NULL,
    owner_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    data_json JSONB NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS plugin_collections_lookup_idx
    ON plugin_collections (plugin_id, collection, owner_id);

CREATE INDEX IF NOT EXISTS plugin_collections_gin_idx
    ON plugin_collections USING GIN (data_json);

CREATE TABLE IF NOT EXISTS plugin_entity_links (
    id BIGSERIAL PRIMARY KEY,
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    target_kind TEXT NOT NULL,
    target_id TEXT NOT NULL,
    external_kind TEXT NOT NULL,
    external_id TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT '',
    tone TEXT NOT NULL DEFAULT 'neutral',
    url TEXT,
    meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at BIGINT NOT NULL,
    UNIQUE (plugin_id, target_kind, target_id, external_kind, external_id)
);

CREATE INDEX IF NOT EXISTS plugin_entity_links_target_idx
    ON plugin_entity_links (target_kind, target_id);

CREATE TABLE IF NOT EXISTS plugin_mounts (
    id BIGSERIAL PRIMARY KEY,
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    mount_key TEXT NOT NULL,
    display_name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'folder',
    config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    UNIQUE (plugin_id, user_id, mount_key)
);

CREATE TABLE IF NOT EXISTS plugin_events_outbox (
    id BIGSERIAL PRIMARY KEY,
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    target_zone TEXT NOT NULL DEFAULT 'vpn',
    event_type TEXT NOT NULL,
    payload_json JSONB NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_run_at BIGINT NOT NULL,
    locked_at BIGINT,
    last_error TEXT
);

CREATE INDEX IF NOT EXISTS plugin_events_outbox_due_idx
    ON plugin_events_outbox (target_zone, next_run_at) WHERE locked_at IS NULL;
