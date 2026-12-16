SELECT id, size FROM nodes WHERE owner_id = $1 AND parent_id IS NULL
