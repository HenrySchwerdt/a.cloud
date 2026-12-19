CREATE TABLE IF NOT EXISTS network_zones (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    rank INTEGER NOT NULL,
    cidrs TEXT[] NOT NULL DEFAULT '{}',
    proxy_header_value TEXT NOT NULL DEFAULT '',
    created_at BIGINT NOT NULL
);

INSERT INTO network_zones (id, label, rank, cidrs, proxy_header_value, created_at)
VALUES
    ('public', 'Public', 0, '{}', 'public', EXTRACT(EPOCH FROM NOW())::BIGINT),
    ('vpn', 'VPN', 10, '{}', 'vpn', EXTRACT(EPOCH FROM NOW())::BIGINT),
    ('admin', 'Admin', 20, '{}', 'admin', EXTRACT(EPOCH FROM NOW())::BIGINT)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS exposure_policies (
    target_kind TEXT NOT NULL CHECK (target_kind IN ('app', 'plugin')),
    target_id TEXT NOT NULL,
    min_zone_id TEXT NOT NULL REFERENCES network_zones(id) ON UPDATE CASCADE,
    outside_ui TEXT NOT NULL DEFAULT 'lock' CHECK (outside_ui IN ('hide', 'lock')),
    mask_metadata BOOLEAN NOT NULL DEFAULT FALSE,
    allow_cross_zone_write_only BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (target_kind, target_id)
);

CREATE INDEX IF NOT EXISTS exposure_policies_min_zone_idx
    ON exposure_policies (min_zone_id);
