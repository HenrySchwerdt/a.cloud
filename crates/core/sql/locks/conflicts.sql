SELECT count(*)
FROM node_locks l
WHERE l.expires_at > $2
  AND ($3 OR l.is_exclusive)
  AND (l.node_id = $1
       OR (l.is_infinite AND node_has_ancestor($1, l.node_id))
       OR ($4 AND node_has_ancestor(l.node_id, $1)))
