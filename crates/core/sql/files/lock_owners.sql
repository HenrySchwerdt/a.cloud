SELECT s.owner_id, pg_advisory_xact_lock(s.owner_id)::text
FROM (
    SELECT DISTINCT owner_id
    FROM nodes
    WHERE id = ANY($1)
    ORDER BY owner_id
) s
