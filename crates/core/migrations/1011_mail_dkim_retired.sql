CREATE TABLE mail_dkim_retired (
    domain_id BIGINT NOT NULL REFERENCES mail_domains (id) ON DELETE CASCADE,
    selector TEXT NOT NULL,
    public_key TEXT NOT NULL,
    retired_at BIGINT NOT NULL,
    delete_after BIGINT NOT NULL,
    PRIMARY KEY (domain_id, selector)
);
