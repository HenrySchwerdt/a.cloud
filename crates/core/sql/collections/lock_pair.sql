SELECT id, owner_id, kind, uri, display_name, description, color, timezone, components, sync_seq, changes_floor,
       is_default, created_at
FROM dav_collections
WHERE owner_id = $1 AND kind = $2 AND uri = ANY($3)
ORDER BY id
FOR UPDATE
