CREATE TABLE mail_domains (
    name TEXT PRIMARY KEY CHECK (name = lower(name) AND name <> ''),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE UNIQUE INDEX mail_domains_default ON mail_domains (is_default) WHERE is_default;

CREATE TABLE mail_aliases (
    address TEXT PRIMARY KEY CHECK (address = lower(address) AND position('@' IN address) > 1),
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE
);
CREATE INDEX mail_aliases_user ON mail_aliases (user_id);

CREATE TABLE mail_group_addresses (
    address TEXT PRIMARY KEY CHECK (address = lower(address) AND position('@' IN address) > 1),
    group_id BIGINT NOT NULL REFERENCES groups ON DELETE CASCADE
);
CREATE INDEX mail_group_addresses_group ON mail_group_addresses (group_id);

CREATE FUNCTION mail_password_blocked(account BIGINT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS 'SELECT FALSE';

CREATE VIEW mail_directory_domains AS
SELECT name, is_default
FROM mail_domains
WHERE is_enabled;

CREATE VIEW mail_directory_users AS
SELECT
    u.id AS user_id,
    lower(COALESCE(u.email, u.username || '@' || d.name)) AS email,
    u.display_name AS description
FROM users u
JOIN mail_domains d ON d.is_default AND d.is_enabled
WHERE NOT u.is_disabled;

CREATE VIEW mail_directory_secrets AS
SELECT u.id AS user_id, u.password AS secret
FROM users u
WHERE NOT u.is_disabled AND NOT mail_password_blocked(u.id)
UNION ALL
SELECT t.user_id, '{BLAKE3}' || encode(t.token_hash, 'base64') AS secret
FROM app_tokens t
JOIN users u ON u.id = t.user_id
WHERE NOT u.is_disabled;

CREATE VIEW mail_directory_logins AS
SELECT x.login, p.email, 'individual' AS class, p.description, s.secret
FROM (
    SELECT user_id, email AS login FROM mail_directory_users
    UNION ALL
    SELECT a.user_id, a.address FROM mail_aliases a
    UNION ALL
    SELECT u.id, lower(u.username || '@' || d.name)
    FROM users u JOIN mail_domains d ON d.is_default AND d.is_enabled
) x
JOIN mail_directory_users p ON p.user_id = x.user_id
LEFT JOIN mail_directory_secrets s ON s.user_id = x.user_id;

CREATE VIEW mail_directory_recipients AS
SELECT DISTINCT x.address, p.email, 'individual' AS class, p.description
FROM (
    SELECT user_id, email AS address FROM mail_directory_users
    UNION ALL
    SELECT a.user_id, a.address FROM mail_aliases a
) x
JOIN mail_directory_users p ON p.user_id = x.user_id
UNION ALL
SELECT g.address, g.address AS email, 'group' AS class, grp.name AS description
FROM mail_group_addresses g
JOIN groups grp ON grp.id = g.group_id;

CREATE VIEW mail_directory_memberships AS
SELECT lower(u.email) AS member, g.address AS "group"
FROM mail_directory_users u
JOIN group_members m ON m.user_id = u.user_id
JOIN mail_group_addresses g ON g.group_id = m.group_id;

CREATE VIEW mail_directory_aliases AS
SELECT p.email AS owner, a.address AS alias
FROM mail_aliases a
JOIN mail_directory_users p ON p.user_id = a.user_id;

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'acloud_mail_directory') THEN
        CREATE ROLE acloud_mail_directory NOLOGIN;
    END IF;
END
$$;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM acloud_mail_directory;
GRANT SELECT ON mail_directory_domains, mail_directory_logins, mail_directory_recipients,
    mail_directory_memberships, mail_directory_aliases TO acloud_mail_directory;
