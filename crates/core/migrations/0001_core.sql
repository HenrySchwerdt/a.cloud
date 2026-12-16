CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username TEXT NOT NULL,
    display_name TEXT NOT NULL,
    email TEXT,
    password TEXT NOT NULL,
    remember_token TEXT,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    is_disabled BOOLEAN NOT NULL DEFAULT FALSE,
    quota_bytes BIGINT CHECK (quota_bytes >= 0),
    created_at BIGINT NOT NULL
);
CREATE UNIQUE INDEX users_username ON users (lower(username));
CREATE UNIQUE INDEX users_email ON users (lower(email));

CREATE TABLE groups (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL
);
CREATE UNIQUE INDEX groups_name ON groups (lower(name));

CREATE TABLE group_members (
    group_id BIGINT NOT NULL REFERENCES groups ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    PRIMARY KEY (group_id, user_id)
);
CREATE INDEX group_members_user ON group_members (user_id);

CREATE TABLE app_tokens (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    name TEXT NOT NULL,
    token_hash BYTEA NOT NULL UNIQUE,
    created_at BIGINT NOT NULL,
    last_used_at BIGINT
);
CREATE INDEX app_tokens_user ON app_tokens (user_id);

CREATE TABLE login_flows (
    poll_hash BYTEA PRIMARY KEY,
    login_hash BYTEA NOT NULL UNIQUE,
    user_id BIGINT REFERENCES users ON DELETE CASCADE,
    client_name TEXT NOT NULL,
    expires_at BIGINT NOT NULL
);

CREATE TABLE nodes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    parent_id BIGINT REFERENCES nodes ON DELETE CASCADE,
    name TEXT COLLATE "C" NOT NULL,
    is_dir BOOLEAN NOT NULL,
    size BIGINT NOT NULL DEFAULT 0,
    mime TEXT NOT NULL,
    blob TEXT,
    etag TEXT NOT NULL,
    mtime BIGINT NOT NULL,
    created_at BIGINT NOT NULL,
    trashed_at BIGINT,
    CHECK (is_dir = (blob IS NULL))
) WITH (fillfactor = 85);
CREATE UNIQUE INDEX nodes_live_name ON nodes (parent_id, name) WHERE trashed_at IS NULL;
CREATE UNIQUE INDEX nodes_root ON nodes (owner_id) WHERE parent_id IS NULL;
CREATE INDEX nodes_trash ON nodes (owner_id, trashed_at DESC) WHERE trashed_at IS NOT NULL;
CREATE INDEX nodes_trash_parent ON nodes (parent_id) WHERE trashed_at IS NOT NULL;
CREATE INDEX nodes_recent ON nodes (owner_id, mtime DESC) WHERE NOT is_dir AND trashed_at IS NULL;
CREATE INDEX nodes_blob ON nodes (blob) WHERE blob IS NOT NULL;
CREATE INDEX nodes_search ON nodes USING gin (name gin_trgm_ops);

CREATE TABLE versions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    node_id BIGINT NOT NULL REFERENCES nodes ON DELETE CASCADE,
    blob TEXT NOT NULL,
    size BIGINT NOT NULL,
    mtime BIGINT NOT NULL
);
CREATE INDEX versions_node ON versions (node_id, id DESC);
CREATE INDEX versions_blob ON versions (blob);

CREATE TABLE dead_blobs (
    blob TEXT PRIMARY KEY,
    dead_since BIGINT NOT NULL
);

CREATE TABLE stars (
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    node_id BIGINT NOT NULL REFERENCES nodes ON DELETE CASCADE,
    PRIMARY KEY (user_id, node_id)
);
CREATE INDEX stars_node ON stars (node_id);

CREATE TABLE shares (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    node_id BIGINT NOT NULL REFERENCES nodes ON DELETE CASCADE,
    sharer_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    user_id BIGINT REFERENCES users ON DELETE CASCADE,
    group_id BIGINT REFERENCES groups ON DELETE CASCADE,
    token TEXT UNIQUE,
    password TEXT,
    permissions INTEGER NOT NULL,
    expires_at BIGINT,
    created_at BIGINT NOT NULL,
    CHECK (num_nonnulls(user_id, group_id, token) = 1)
);
CREATE UNIQUE INDEX shares_user ON shares (user_id, node_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX shares_group ON shares (group_id, node_id) WHERE group_id IS NOT NULL;
CREATE INDEX shares_node ON shares (node_id);

CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE FUNCTION node_is_reachable(node BIGINT) RETURNS BOOLEAN
LANGUAGE sql STABLE PARALLEL SAFE AS $$
    WITH RECURSIVE up AS (
        SELECT parent_id, trashed_at FROM nodes WHERE id = node
        UNION ALL
        SELECT n.parent_id, n.trashed_at FROM nodes n JOIN up ON n.id = up.parent_id
    )
    SELECT count(*) > 0 AND bool_and(trashed_at IS NULL) FROM up
$$;

CREATE FUNCTION mark_dead_blob() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    IF old.blob IS NOT NULL THEN
        INSERT INTO dead_blobs (blob, dead_since)
        VALUES (old.blob, extract(epoch FROM now())::bigint)
        ON CONFLICT (blob) DO NOTHING;
    END IF;
    RETURN NULL;
END
$$;
CREATE TRIGGER nodes_dead_blob AFTER DELETE ON nodes
    FOR EACH ROW EXECUTE FUNCTION mark_dead_blob();
CREATE TRIGGER versions_dead_blob AFTER DELETE ON versions
    FOR EACH ROW EXECUTE FUNCTION mark_dead_blob();
