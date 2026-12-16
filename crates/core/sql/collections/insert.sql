INSERT INTO dav_collections
    (owner_id, kind, uri, display_name, description, color, timezone, components, is_default, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
RETURNING id, owner_id, kind, uri, display_name, description, color, timezone, components, sync_seq, changes_floor,
          is_default, created_at
