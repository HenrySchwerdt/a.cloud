SELECT id, collection_id, uri, uid, etag, data, size, component, first_start, last_end,
       is_recurring, class, created_at, modified_at
FROM dav_objects
WHERE collection_id = $1
  AND component = $2
  AND strpos(lower(replace(replace(data, E'\r\n ', ''), E'\n ', '')), $3) > 0
ORDER BY modified_at DESC
LIMIT $4
