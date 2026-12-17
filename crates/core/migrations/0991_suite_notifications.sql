CREATE TABLE suite_notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    app TEXT NOT NULL CHECK (app ~ '^[a-z]{2,24}$'),
    kind TEXT NOT NULL CHECK (char_length(kind) BETWEEN 1 AND 64),
    title TEXT NOT NULL CHECK (char_length(title) <= 300),
    details JSONB NOT NULL DEFAULT '{}',
    href TEXT CHECK (href IS NULL OR (href LIKE '/%' AND href NOT LIKE '//%' AND char_length(href) <= 500)),
    created_at BIGINT NOT NULL,
    read_at BIGINT
);

CREATE INDEX suite_notifications_by_user ON suite_notifications (user_id, id DESC);
