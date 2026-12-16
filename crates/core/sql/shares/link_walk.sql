WITH RECURSIVE
{{live_link}},
walk AS (
    SELECT node_id AS id, 0 AS depth FROM s
    UNION ALL
    SELECT c.id, w.depth + 1
    FROM walk w
    JOIN nodes c ON c.parent_id = w.id
                AND c.name = $3[w.depth + 1]
                AND c.trashed_at IS NULL
    WHERE w.depth < cardinality($3)
)
SELECT
    {{entry_plain}},
    s.permissions,
    FALSE AS is_mount
FROM walk w
JOIN nodes n ON n.id = w.id
JOIN users o ON o.id = n.owner_id
CROSS JOIN s
WHERE w.depth = cardinality($3)
