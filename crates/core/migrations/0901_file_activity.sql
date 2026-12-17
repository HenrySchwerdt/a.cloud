CREATE TABLE file_activity (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    node_id BIGINT NOT NULL REFERENCES nodes (id) ON DELETE CASCADE,
    actor_id BIGINT REFERENCES users (id) ON DELETE SET NULL,
    kind TEXT NOT NULL CHECK (kind IN ('created', 'updated', 'renamed', 'moved', 'trashed', 'restored', 'shared', 'unshared', 'commented')),
    detail TEXT CHECK (detail IS NULL OR char_length(detail) <= 300),
    created_at BIGINT NOT NULL
);
CREATE INDEX file_activity_node ON file_activity (node_id, id DESC);
