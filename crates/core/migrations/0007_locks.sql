CREATE FUNCTION node_has_ancestor(node BIGINT, ancestor BIGINT) RETURNS BOOLEAN
LANGUAGE sql STABLE PARALLEL SAFE AS $$
    WITH RECURSIVE up AS (
        SELECT parent_id FROM nodes WHERE id = node
        UNION ALL
        SELECT n.parent_id FROM nodes n JOIN up ON n.id = up.parent_id
    )
    SELECT EXISTS (SELECT 1 FROM up WHERE parent_id = ancestor)
$$;

CREATE TABLE node_locks (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    node_id BIGINT NOT NULL REFERENCES nodes ON DELETE CASCADE,
    owner_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    is_exclusive BOOLEAN NOT NULL,
    is_infinite BOOLEAN NOT NULL,
    owner_info TEXT NOT NULL DEFAULT '',
    timeout BIGINT NOT NULL CHECK (timeout > 0),
    created_at BIGINT NOT NULL,
    expires_at BIGINT NOT NULL
);
CREATE INDEX node_locks_node ON node_locks (node_id);
CREATE INDEX node_locks_owner ON node_locks (owner_id, expires_at);
CREATE INDEX node_locks_expiry ON node_locks (expires_at);
