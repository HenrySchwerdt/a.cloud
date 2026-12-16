CREATE FUNCTION grant_bits(sharer BIGINT, node BIGINT, perms INTEGER, at BIGINT, depth INTEGER) RETURNS INTEGER
LANGUAGE sql STABLE AS $$ SELECT 0 $$;

CREATE FUNCTION share_bits_at(uid BIGINT, node BIGINT, at BIGINT, depth INTEGER) RETURNS INTEGER
LANGUAGE sql STABLE AS $$ SELECT 0 $$;

CREATE OR REPLACE FUNCTION share_bits_at(uid BIGINT, node BIGINT, at BIGINT, depth INTEGER) RETURNS INTEGER
LANGUAGE sql STABLE AS $$
    WITH RECURSIVE up AS (
        SELECT id, parent_id, trashed_at FROM nodes WHERE id = node
        UNION ALL
        SELECT n.id, n.parent_id, n.trashed_at FROM nodes n JOIN up ON n.id = up.parent_id
    )
    SELECT CASE WHEN bool_and(trashed_at IS NULL) THEN COALESCE((
        SELECT bit_or(grant_bits(s.sharer_id, s.node_id, s.permissions, at, depth))
        FROM shares s
        WHERE s.node_id IN (SELECT id FROM up)
          AND (s.expires_at IS NULL OR s.expires_at > at)
          AND (s.user_id = uid OR s.group_id IN (SELECT group_id FROM group_members WHERE user_id = uid))
    ), 0) ELSE 0 END FROM up
$$;

CREATE OR REPLACE FUNCTION grant_bits(sharer BIGINT, node BIGINT, perms INTEGER, at BIGINT, depth INTEGER) RETURNS INTEGER
LANGUAGE sql STABLE AS $$
    SELECT CASE
        WHEN (SELECT owner_id FROM nodes WHERE id = node) = sharer THEN perms
        WHEN depth >= 4 THEN 0
        ELSE COALESCE((
            SELECT CASE WHEN b & 16 = 16 THEN perms & b ELSE 0 END
            FROM (SELECT share_bits_at(sharer, node, at, depth + 1) AS b) x
        ), 0)
    END
$$;

CREATE OR REPLACE FUNCTION share_bits(uid BIGINT, node BIGINT, at BIGINT) RETURNS INTEGER
LANGUAGE sql STABLE PARALLEL SAFE AS $$ SELECT share_bits_at(uid, node, at, 0) $$;
