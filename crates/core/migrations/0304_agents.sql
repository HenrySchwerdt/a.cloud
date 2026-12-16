CREATE TABLE agent_tokens (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    name TEXT NOT NULL,
    token_hash BYTEA NOT NULL UNIQUE,
    scopes INTEGER NOT NULL CHECK (scopes BETWEEN 1 AND 7 AND scopes & 1 = 1),
    created_at BIGINT NOT NULL,
    expires_at BIGINT NOT NULL,
    last_used_at BIGINT,
    revoked_at BIGINT
);
CREATE INDEX agent_tokens_user ON agent_tokens (user_id);

CREATE TABLE agent_token_folders (
    token_id BIGINT NOT NULL REFERENCES agent_tokens ON DELETE CASCADE,
    node_id BIGINT NOT NULL REFERENCES nodes ON DELETE CASCADE,
    PRIMARY KEY (token_id, node_id)
);
CREATE INDEX agent_token_folders_node ON agent_token_folders (node_id);

CREATE TABLE agent_calls (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    token_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    agent_name TEXT NOT NULL,
    tool TEXT NOT NULL,
    summary TEXT NOT NULL,
    outcome TEXT NOT NULL,
    created_at BIGINT NOT NULL
);
CREATE INDEX agent_calls_token_time ON agent_calls (token_id, created_at);
CREATE INDEX agent_calls_user_time ON agent_calls (user_id, id DESC);
