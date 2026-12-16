SELECT DISTINCT ON (uri) uri, seq, is_deleted
FROM dav_changes
WHERE collection_id = $1 AND seq > $2
ORDER BY uri, seq DESC
