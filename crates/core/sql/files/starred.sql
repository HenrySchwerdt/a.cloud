SELECT
    {{entry_one}},
    a.bits AS permissions,
    {{is_mount}} AS is_mount
FROM stars st
JOIN nodes n ON n.id = st.node_id
JOIN users o ON o.id = n.owner_id
CROSS JOIN LATERAL (SELECT {{access_bits}} AS bits) a
WHERE st.user_id = $1 AND a.bits > 0
ORDER BY n.name, n.id
