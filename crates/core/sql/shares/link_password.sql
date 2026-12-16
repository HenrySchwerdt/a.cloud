SELECT sh.password
FROM shares sh
JOIN users u ON u.id = sh.sharer_id
WHERE sh.token = $1
  AND (NOT u.is_disabled OR u.is_team)
  AND (sh.expires_at IS NULL OR sh.expires_at > $2)
  AND node_is_reachable(sh.node_id)
  AND grant_bits(sh.sharer_id, sh.node_id, sh.permissions, $2, 0) > 0
