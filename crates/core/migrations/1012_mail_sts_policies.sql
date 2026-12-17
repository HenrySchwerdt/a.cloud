CREATE TABLE mail_sts_policies (
    domain TEXT PRIMARY KEY,
    policy_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    mx TEXT[] NOT NULL,
    max_age BIGINT NOT NULL,
    fetched_at BIGINT NOT NULL
);
