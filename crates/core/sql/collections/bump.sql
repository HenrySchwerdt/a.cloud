UPDATE dav_collections SET sync_seq = sync_seq + 1 WHERE id = $1 RETURNING sync_seq
