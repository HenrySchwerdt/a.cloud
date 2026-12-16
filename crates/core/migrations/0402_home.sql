ALTER TABLE users ADD COLUMN start_page TEXT NOT NULL DEFAULT 'home' CHECK (start_page IN ('home', 'files'));

CREATE TABLE backup_runs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    finished_at BIGINT NOT NULL,
    blob_count BIGINT NOT NULL,
    blob_bytes BIGINT NOT NULL
);
