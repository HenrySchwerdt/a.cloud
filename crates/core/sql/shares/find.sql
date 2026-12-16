{{share_select}}
WHERE s.id = $2 AND (s.sharer_id = $1 OR n.owner_id = $1)
