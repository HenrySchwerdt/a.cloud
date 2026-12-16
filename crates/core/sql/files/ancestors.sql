WITH RECURSIVE up AS (
    SELECT id, parent_id, name, 0 AS depth
    FROM nodes
    WHERE id = $3
    UNION ALL
    SELECT n.id, n.parent_id, n.name, up.depth + 1
    FROM nodes n
    JOIN up ON n.id = up.parent_id
)
SELECT
    up.id,
    up.name,
    EXISTS (
        SELECT 1 FROM shares s WHERE s.node_id = up.id AND {{applicable}}
    ) AS is_shared_with_me
FROM up
ORDER BY up.depth
