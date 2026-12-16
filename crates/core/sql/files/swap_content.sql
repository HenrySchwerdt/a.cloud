UPDATE nodes
SET blob = $2, size = $3, mtime = $4, checksum = $5, modified_by = $6, etag = fresh_etag()
WHERE id = $1
