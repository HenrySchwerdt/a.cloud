INSERT INTO calendar_changes (token, user_id, created_at) VALUES ($1, $2, $3) RETURNING id
