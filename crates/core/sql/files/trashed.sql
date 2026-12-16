SELECT
    {{entry_many}},
    31 AS permissions,
    FALSE AS is_mount
FROM nodes n
JOIN users o ON o.id = n.owner_id
WHERE n.owner_id = $1 AND n.trashed_at IS NOT NULL
ORDER BY n.trashed_at DESC, n.id DESC
