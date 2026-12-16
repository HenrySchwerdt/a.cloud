CREATE TABLE oidc_providers (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
    label TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 60),
    issuer TEXT NOT NULL,
    client_id TEXT NOT NULL,
    client_secret_sealed TEXT,
    scopes TEXT NOT NULL DEFAULT 'openid profile email',
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    auto_create BOOLEAN NOT NULL DEFAULT FALSE,
    link_by_verified_email BOOLEAN NOT NULL DEFAULT FALSE,
    allowed_domains TEXT[] NOT NULL DEFAULT '{}',
    allowed_groups TEXT[] NOT NULL DEFAULT '{}',
    claim_username TEXT NOT NULL DEFAULT 'preferred_username',
    claim_display_name TEXT NOT NULL DEFAULT 'name',
    claim_email TEXT NOT NULL DEFAULT 'email',
    claim_quota TEXT,
    claim_groups TEXT,
    claim_admin TEXT,
    admin_values TEXT[] NOT NULL DEFAULT '{}',
    sync_groups BOOLEAN NOT NULL DEFAULT FALSE,
    created_at BIGINT NOT NULL
);
CREATE UNIQUE INDEX oidc_providers_slug ON oidc_providers (slug);
CREATE UNIQUE INDEX oidc_providers_client ON oidc_providers (issuer, client_id);

CREATE TABLE identities (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    provider_id BIGINT REFERENCES oidc_providers ON DELETE SET NULL,
    issuer TEXT NOT NULL,
    subject TEXT NOT NULL,
    email TEXT,
    created_at BIGINT NOT NULL,
    last_login_at BIGINT
);
CREATE UNIQUE INDEX identities_subject ON identities (issuer, subject);
CREATE INDEX identities_user ON identities (user_id);

CREATE TABLE sso_memberships (
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    group_id BIGINT NOT NULL REFERENCES groups ON DELETE CASCADE,
    PRIMARY KEY (user_id, group_id)
);

CREATE TABLE login_sessions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    token_hash BYTEA NOT NULL UNIQUE,
    method TEXT NOT NULL,
    ip TEXT NOT NULL,
    user_agent TEXT NOT NULL,
    created_at BIGINT NOT NULL,
    last_seen_at BIGINT NOT NULL,
    provider_id BIGINT REFERENCES oidc_providers ON DELETE SET NULL,
    issuer TEXT,
    subject TEXT,
    provider_sid TEXT,
    id_token_sealed TEXT
);
CREATE INDEX login_sessions_user ON login_sessions (user_id, last_seen_at DESC);
CREATE INDEX login_sessions_provider ON login_sessions (issuer, subject);

CREATE FUNCTION users_end_sessions() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.remember_token := NULL;
    DELETE FROM login_sessions WHERE user_id = NEW.id;
    RETURN NEW;
END
$$;
CREATE TRIGGER users_end_sessions BEFORE UPDATE ON users FOR EACH ROW
    WHEN ((NEW.is_disabled AND NOT OLD.is_disabled)
          OR (OLD.is_admin AND NOT NEW.is_admin)
          OR NEW.password IS DISTINCT FROM OLD.password)
    EXECUTE FUNCTION users_end_sessions();
