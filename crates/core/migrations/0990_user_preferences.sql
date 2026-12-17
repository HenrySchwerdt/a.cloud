CREATE TABLE user_preferences (
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    key TEXT NOT NULL CHECK (key IN ('theme')),
    value TEXT NOT NULL CHECK (char_length(value) <= 32),
    PRIMARY KEY (user_id, key)
);
