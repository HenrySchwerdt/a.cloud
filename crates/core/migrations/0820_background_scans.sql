CREATE INDEX chat_notifications_created ON chat_notifications (created_at);
CREATE INDEX users_ended ON users (id) WHERE is_disabled OR deleted_at IS NOT NULL;
