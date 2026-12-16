SELECT l.id, l.node_id, l.owner_id, l.token, l.is_exclusive, l.is_infinite,
       l.owner_info, l.timeout, l.expires_at
FROM node_locks l
WHERE l.expires_at > $2
  AND (l.node_id = ANY($3)
       OR (l.is_infinite AND node_has_ancestor($1, l.node_id)))
ORDER BY l.id
