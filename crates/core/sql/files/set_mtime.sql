UPDATE nodes SET mtime = $2, etag = fresh_etag() WHERE id = $1
