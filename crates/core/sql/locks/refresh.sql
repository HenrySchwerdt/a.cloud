UPDATE node_locks l
SET timeout = $3, expires_at = $2 + $3
WHERE l.token = $1
  AND l.expires_at > $2
  AND (l.node_id = $4 OR (l.is_infinite AND node_has_ancestor($4, l.node_id)))
RETURNING id, node_id, owner_id, token, is_exclusive, is_infinite, owner_info, timeout, expires_at
