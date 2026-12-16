WITH parent AS NOT MATERIALIZED (
    SELECT p.id,
           CASE WHEN p.owner_id = $1 THEN 31 ELSE share_bits($1, p.id, $2) END AS bits
    FROM nodes p
    WHERE p.id = $3
)
SELECT n.id, n.name, n.is_dir, n.size, n.mime, n.mtime, n.owner_id, o.display_name AS owner_name
FROM parent
JOIN nodes n ON n.parent_id = parent.id AND n.trashed_at IS NULL
JOIN users o ON o.id = n.owner_id
WHERE parent.bits > 0
