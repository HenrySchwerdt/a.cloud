WITH
{{live_link}}
SELECT
    {{entry_plain}},
    s.permissions,
    FALSE AS is_mount
FROM s
JOIN nodes n ON n.parent_id = $3 AND n.trashed_at IS NULL
JOIN users o ON o.id = n.owner_id
WHERE {{inside_link}}
  AND node_is_reachable($3)
ORDER BY n.name
