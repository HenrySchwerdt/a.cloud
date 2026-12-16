SELECT id, collection_id, uri, uid, etag, data, size, component, first_start, last_end,
       is_recurring, class, created_at, modified_at
FROM dav_objects
WHERE collection_id = $1
  AND ($2::text IS NULL OR component = $2)
  AND ($3::bigint IS NULL OR last_end IS NULL OR last_end > $3)
  AND ($4::bigint IS NULL OR first_start IS NULL OR first_start < $4)
ORDER BY uri
LIMIT $5
