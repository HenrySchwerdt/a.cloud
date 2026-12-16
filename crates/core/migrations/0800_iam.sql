CREATE TABLE iam_rules (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    effect TEXT NOT NULL CHECK (effect IN ('allow', 'deny')),
    actions TEXT[] NOT NULL CHECK (cardinality(actions) BETWEEN 1 AND 32),
    principal_kind TEXT CHECK (principal_kind IN ('user', 'group')),
    principal_id BIGINT,
    scope_kind TEXT,
    scope_id BIGINT,
    condition TEXT NOT NULL DEFAULT 'always' CHECK (condition IN ('always', 'role_below')),
    condition_role TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    builtin_key TEXT UNIQUE,
    created_by BIGINT REFERENCES users ON DELETE SET NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    CHECK ((principal_kind IS NULL) = (principal_id IS NULL)),
    CHECK ((condition = 'role_below') = (condition_role IS NOT NULL))
);
CREATE INDEX iam_rules_enabled ON iam_rules (enabled, effect);

INSERT INTO iam_rules
    (name, description, effect, actions, condition, condition_role, builtin_key, created_at, updated_at)
VALUES (
    'Only space admins may restrict pages',
    'Setting who may view or edit a wiki page is limited to admins of the space. Switch it off to let everyone with edit rights restrict pages.',
    'deny',
    ARRAY['wiki.page.restrict'],
    'role_below',
    'admin',
    'wiki.restrict-admins-only',
    0,
    0
);
