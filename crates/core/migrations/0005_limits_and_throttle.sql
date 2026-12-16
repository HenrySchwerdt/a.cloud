CREATE INDEX login_flows_expiry ON login_flows (expires_at);

ALTER TABLE users
    ADD COLUMN node_count BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN version_bytes BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN max_nodes BIGINT CHECK (max_nodes >= 0);

ALTER TABLE versions ADD COLUMN owner_id BIGINT REFERENCES users ON DELETE CASCADE;
UPDATE versions v SET owner_id = n.owner_id FROM nodes n WHERE n.id = v.node_id;
ALTER TABLE versions ALTER COLUMN owner_id SET NOT NULL;
CREATE INDEX versions_owner ON versions (owner_id, id);

UPDATE users u SET node_count = c.n FROM (SELECT owner_id, count(*) AS n FROM nodes GROUP BY owner_id) c WHERE c.owner_id = u.id;
UPDATE users u SET version_bytes = c.total FROM (SELECT owner_id, sum(size) AS total FROM versions GROUP BY owner_id) c WHERE c.owner_id = u.id;

CREATE FUNCTION versions_set_owner() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.owner_id := (SELECT owner_id FROM nodes WHERE id = NEW.node_id);
    RETURN NEW;
END
$$;
CREATE TRIGGER versions_owner_fill BEFORE INSERT ON versions
    FOR EACH ROW EXECUTE FUNCTION versions_set_owner();

CREATE FUNCTION nodes_counted_in() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE users u SET node_count = u.node_count + c.n
    FROM (SELECT owner_id, count(*) AS n FROM added GROUP BY owner_id) c WHERE u.id = c.owner_id;
    RETURN NULL;
END
$$;
CREATE TRIGGER nodes_counted_in AFTER INSERT ON nodes
    REFERENCING NEW TABLE AS added FOR EACH STATEMENT EXECUTE FUNCTION nodes_counted_in();

CREATE FUNCTION nodes_counted_out() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE users u SET node_count = u.node_count - c.n
    FROM (SELECT owner_id, count(*) AS n FROM removed GROUP BY owner_id) c WHERE u.id = c.owner_id;
    RETURN NULL;
END
$$;
CREATE TRIGGER nodes_counted_out AFTER DELETE ON nodes
    REFERENCING OLD TABLE AS removed FOR EACH STATEMENT EXECUTE FUNCTION nodes_counted_out();

CREATE FUNCTION versions_counted_in() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE users u SET version_bytes = u.version_bytes + c.total
    FROM (SELECT owner_id, sum(size) AS total FROM added GROUP BY owner_id) c WHERE u.id = c.owner_id;
    RETURN NULL;
END
$$;
CREATE TRIGGER versions_counted_in AFTER INSERT ON versions
    REFERENCING NEW TABLE AS added FOR EACH STATEMENT EXECUTE FUNCTION versions_counted_in();

CREATE FUNCTION versions_counted_out() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE users u SET version_bytes = u.version_bytes - c.total
    FROM (SELECT owner_id, sum(size) AS total FROM removed GROUP BY owner_id) c WHERE u.id = c.owner_id;
    RETURN NULL;
END
$$;
CREATE TRIGGER versions_counted_out AFTER DELETE ON versions
    REFERENCING OLD TABLE AS removed FOR EACH STATEMENT EXECUTE FUNCTION versions_counted_out();

CREATE UNLOGGED TABLE login_attempts (
    key TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL,
    started BIGINT NOT NULL
);

CREATE FUNCTION notify_auth() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    PERFORM pg_notify('acloud_auth', '');
    RETURN NULL;
END
$$;
CREATE TRIGGER users_auth_changed AFTER UPDATE OF username, email, password, remember_token, is_admin, is_disabled, quota_bytes, display_name
    ON users FOR EACH STATEMENT EXECUTE FUNCTION notify_auth();
CREATE TRIGGER users_auth_deleted AFTER DELETE ON users FOR EACH STATEMENT EXECUTE FUNCTION notify_auth();
CREATE TRIGGER app_tokens_auth_deleted AFTER DELETE ON app_tokens FOR EACH STATEMENT EXECUTE FUNCTION notify_auth();

DROP INDEX nodes_search;
CREATE INDEX nodes_search ON nodes USING gin (owner_id, lower(name COLLATE "und-x-icu") gin_trgm_ops);
