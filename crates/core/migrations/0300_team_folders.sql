ALTER TABLE users ADD COLUMN is_team BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD CONSTRAINT users_team_is_locked CHECK (NOT is_team OR (is_disabled AND NOT is_admin));

CREATE TABLE team_folders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id BIGINT NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
    node_id BIGINT NOT NULL UNIQUE REFERENCES nodes ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at BIGINT NOT NULL,
    deleted_at BIGINT
);
CREATE UNIQUE INDEX team_folders_live_name ON team_folders (lower(name)) WHERE deleted_at IS NULL;

CREATE TABLE team_folder_groups (
    team_id BIGINT NOT NULL REFERENCES team_folders ON DELETE CASCADE,
    group_id BIGINT NOT NULL REFERENCES groups ON DELETE CASCADE,
    permissions INTEGER NOT NULL CHECK (permissions BETWEEN 1 AND 31 AND permissions & 1 = 1),
    PRIMARY KEY (team_id, group_id)
);
CREATE INDEX team_folder_groups_group ON team_folder_groups (group_id);
