UPDATE dav_collections
SET display_name = $2, description = $3, color = $4, timezone = $5
WHERE id = $1
RETURNING id, owner_id, kind, uri, display_name, description, color, timezone, components, sync_seq, changes_floor,
          is_default, created_at
