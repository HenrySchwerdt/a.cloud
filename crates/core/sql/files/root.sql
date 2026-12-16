SELECT
    {{entry_one}},
    31 AS permissions,
    FALSE AS is_mount
FROM nodes n
JOIN users o ON o.id = n.owner_id
WHERE n.owner_id = $1 AND n.parent_id IS NULL
