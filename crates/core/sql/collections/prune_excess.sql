WITH ranked AS (
    SELECT collection_id, seq, row_number() OVER (PARTITION BY collection_id ORDER BY seq DESC) AS position
    FROM dav_changes
), cut AS (
    SELECT collection_id, max(seq) AS floor
    FROM ranked
    WHERE position > $1
    GROUP BY collection_id
), raised AS (
    UPDATE dav_collections c
    SET changes_floor = GREATEST(c.changes_floor, cut.floor)
    FROM cut
    WHERE c.id = cut.collection_id
)
DELETE FROM dav_changes d USING cut
WHERE d.collection_id = cut.collection_id AND d.seq <= cut.floor
