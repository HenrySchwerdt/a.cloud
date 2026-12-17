CREATE TABLE user_invitations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    token_hash BYTEA NOT NULL UNIQUE,
    email TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    group_ids BIGINT[] NOT NULL DEFAULT '{}',
    quota_bytes BIGINT CHECK (quota_bytes IS NULL OR quota_bytes >= 0),
    created_by BIGINT REFERENCES users ON DELETE SET NULL,
    created_at BIGINT NOT NULL,
    expires_at BIGINT NOT NULL,
    used_at BIGINT,
    revoked_at BIGINT
);
CREATE INDEX user_invitations_open ON user_invitations (expires_at) WHERE used_at IS NULL AND revoked_at IS NULL;
