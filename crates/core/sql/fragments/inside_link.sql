EXISTS (
    WITH RECURSIVE up AS (
        SELECT id, parent_id FROM nodes WHERE id = $3
        UNION ALL
        SELECT p.id, p.parent_id FROM nodes p JOIN up ON p.id = up.parent_id
    )
    SELECT 1 FROM up WHERE up.id = s.node_id
)
