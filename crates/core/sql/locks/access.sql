SELECT n.owner_id
FROM nodes n
WHERE n.id = $2
  AND n.trashed_at IS NULL
  AND (n.owner_id = $1 OR share_bits($1, n.id, $3) & 2 = 2)
