SELECT id, collection_id, uri, uid, etag, data, size, component, first_start, last_end,
       is_recurring, class, created_at, modified_at
FROM dav_objects
WHERE collection_id = $1 AND uri = ANY($2)
ORDER BY uri
