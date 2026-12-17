ALTER TABLE users ADD COLUMN time_zone TEXT NOT NULL DEFAULT '' CHECK (length(time_zone) <= 64);

CREATE TABLE user_avatars (
    user_id BIGINT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
    png BYTEA NOT NULL,
    updated_at BIGINT NOT NULL
);

CREATE TABLE instance_logo (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    mime TEXT NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp')),
    bytes BYTEA NOT NULL,
    updated_at BIGINT NOT NULL
);
