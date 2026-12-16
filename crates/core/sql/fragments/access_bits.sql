CASE
    WHEN n.owner_id = $1 THEN CASE WHEN node_is_reachable(n.id) THEN 31 ELSE 0 END
    ELSE share_bits($1, n.id, $2)
END
