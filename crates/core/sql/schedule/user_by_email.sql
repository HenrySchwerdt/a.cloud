SELECT id, username, display_name, email, is_admin, is_disabled, quota_bytes, created_at FROM users WHERE lower(email) = lower($1) AND NOT is_disabled
