DELETE FROM shares WHERE id = $1 RETURNING user_id, group_id
