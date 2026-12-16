SELECT EXISTS (
    SELECT 1
    FROM node_locks l
    WHERE l.token = $1
      AND l.expires_at > $2
      AND ((l.node_id = $3 AND ($4 OR l.is_infinite))
           OR (l.is_infinite AND l.node_id <> $3 AND node_has_ancestor($3, l.node_id)))
)
