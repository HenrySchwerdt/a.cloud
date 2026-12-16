WITH cut AS (
    SELECT collection_id, max(seq) AS floor
    FROM dav_changes
    WHERE changed_at < $1
    GROUP BY collection_id
), raised AS (
    UPDATE dav_collections c
    SET changes_floor = GREATEST(c.changes_floor, cut.floor)
    FROM cut
    WHERE c.id = cut.collection_id
)
DELETE FROM dav_changes d USING cut
WHERE d.collection_id = cut.collection_id AND d.seq <= cut.floor
