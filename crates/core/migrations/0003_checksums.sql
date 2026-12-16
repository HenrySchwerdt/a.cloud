ALTER TABLE nodes ADD COLUMN checksum TEXT CHECK (checksum IS NULL OR (blob IS NOT NULL AND length(checksum) <= 160));
ALTER TABLE versions ADD COLUMN checksum TEXT CHECK (checksum IS NULL OR length(checksum) <= 160);
