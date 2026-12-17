CREATE TABLE mail_destinations (
    domain TEXT PRIMARY KEY,
    failures INTEGER NOT NULL,
    next_attempt_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
);
