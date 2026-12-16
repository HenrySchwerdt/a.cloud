UPDATE nodes SET trashed_at = $2, etag = fresh_etag() WHERE id = $1
