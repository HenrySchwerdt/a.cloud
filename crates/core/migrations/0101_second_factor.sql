CREATE TABLE user_security (
    user_id BIGINT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
    totp_secret_sealed TEXT,
    totp_confirmed_at BIGINT,
    totp_last_step BIGINT NOT NULL DEFAULT 0,
    webauthn_handle UUID NOT NULL DEFAULT gen_random_uuid(),
    recovery_generated_at BIGINT
);

CREATE TABLE recovery_codes (
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    code_hash BYTEA NOT NULL,
    used_at BIGINT,
    PRIMARY KEY (user_id, code_hash)
);

CREATE TABLE passkeys (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    credential_id BYTEA NOT NULL UNIQUE,
    name TEXT NOT NULL,
    credential TEXT NOT NULL,
    created_at BIGINT NOT NULL,
    last_used_at BIGINT
);
CREATE INDEX passkeys_user ON passkeys (user_id);

CREATE TRIGGER user_security_auth_changed AFTER INSERT OR UPDATE OR DELETE ON user_security
    FOR EACH STATEMENT EXECUTE FUNCTION notify_auth();
CREATE TRIGGER passkeys_auth_changed AFTER INSERT OR DELETE ON passkeys
    FOR EACH STATEMENT EXECUTE FUNCTION notify_auth();

