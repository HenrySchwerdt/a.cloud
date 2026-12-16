SELECT uri, etag, size, component, class, modified_at
FROM dav_objects
WHERE collection_id = $1
ORDER BY uri
