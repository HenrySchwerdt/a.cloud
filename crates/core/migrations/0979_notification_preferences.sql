CREATE TABLE notification_preferences (
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    app TEXT NOT NULL CHECK (app IN ('files', 'calendar', 'contacts', 'projects', 'wiki', 'chat', 'mail', 'calls')),
    enabled BOOLEAN NOT NULL,
    PRIMARY KEY (user_id, app)
);
