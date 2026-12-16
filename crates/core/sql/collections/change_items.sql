SELECT c.uri AS calendar, c.kind, c.owner_id, i.collection_id, i.uri, i.before_data, i.after_etag
FROM calendar_change_items i
JOIN dav_collections c ON c.id = i.collection_id
WHERE i.change_id = $1
ORDER BY i.collection_id, i.uri
