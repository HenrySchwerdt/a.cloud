INSERT INTO shares (node_id, sharer_id, user_id, group_id, token, password, permissions, expires_at, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
RETURNING id
