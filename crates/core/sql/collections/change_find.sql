SELECT id FROM calendar_changes WHERE token = $1 AND user_id = $2 FOR UPDATE
