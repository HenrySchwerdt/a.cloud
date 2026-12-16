ALTER TABLE users ADD COLUMN deleted_at BIGINT;
ALTER TABLE users ADD CONSTRAINT users_deleted_is_disabled CHECK (deleted_at IS NULL OR is_disabled);
CREATE INDEX users_deleted ON users (deleted_at) WHERE deleted_at IS NOT NULL;
