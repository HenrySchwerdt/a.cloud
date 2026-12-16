CREATE EXTENSION IF NOT EXISTS btree_gin;

DROP INDEX nodes_trash_parent;
CREATE INDEX nodes_parent ON nodes (parent_id);

DROP INDEX nodes_search;
CREATE INDEX nodes_search ON nodes USING gin (owner_id, name gin_trgm_ops);

CREATE INDEX shares_sharer ON shares (sharer_id);
CREATE INDEX shares_expiry ON shares (expires_at) WHERE expires_at IS NOT NULL;

ALTER TABLE shares ADD CONSTRAINT shares_permissions CHECK (permissions BETWEEN 1 AND 31 AND permissions & 1 = 1);
ALTER TABLE users ADD CONSTRAINT users_email_not_blank CHECK (email IS NULL OR email <> '');

CREATE FUNCTION fresh_etag() RETURNS TEXT
LANGUAGE sql VOLATILE PARALLEL SAFE AS $$
    SELECT replace(gen_random_uuid()::text, '-', '')
$$;

CREATE FUNCTION share_bits(uid BIGINT, node BIGINT, at BIGINT) RETURNS INTEGER
LANGUAGE sql STABLE PARALLEL SAFE AS $$
    WITH RECURSIVE up AS (
        SELECT id, parent_id, trashed_at FROM nodes WHERE id = node
        UNION ALL
        SELECT n.id, n.parent_id, n.trashed_at FROM nodes n JOIN up ON n.id = up.parent_id
    )
    SELECT CASE WHEN bool_and(trashed_at IS NULL) THEN COALESCE((
        SELECT bit_or(s.permissions) FROM shares s
        WHERE s.node_id IN (SELECT id FROM up)
          AND (s.expires_at IS NULL OR s.expires_at > at)
          AND (s.user_id = uid OR s.group_id IN (SELECT group_id FROM group_members WHERE user_id = uid))
    ), 0) ELSE 0 END FROM up
$$;
