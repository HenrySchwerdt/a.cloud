CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TEXT SEARCH CONFIGURATION search_german (COPY = german);
ALTER TEXT SEARCH CONFIGURATION search_german
    ALTER MAPPING FOR hword, hword_part, word WITH unaccent, german_stem;
CREATE TEXT SEARCH CONFIGURATION search_english (COPY = english);
ALTER TEXT SEARCH CONFIGURATION search_english
    ALTER MAPPING FOR hword, hword_part, word WITH unaccent, english_stem;
CREATE TEXT SEARCH CONFIGURATION search_simple (COPY = simple);
ALTER TEXT SEARCH CONFIGURATION search_simple
    ALTER MAPPING FOR hword, hword_part, word WITH unaccent, simple;

CREATE TABLE search_doc (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kind SMALLINT NOT NULL,
    ref_id BIGINT NOT NULL,
    title TEXT NOT NULL,
    path TEXT NOT NULL DEFAULT '',
    author_id BIGINT,
    modified_at BIGINT NOT NULL,
    locators BIGINT[] NOT NULL,
    lang TEXT NOT NULL DEFAULT 'simple',
    title_tsv TSVECTOR NOT NULL,
    content_key TEXT,
    indexed_at BIGINT NOT NULL,
    UNIQUE (kind, ref_id)
);
CREATE INDEX search_doc_locators ON search_doc USING gin (locators);
CREATE INDEX search_doc_title_tsv ON search_doc USING gin (title_tsv);
CREATE INDEX search_doc_title_trgm ON search_doc USING gin (lower(title) gin_trgm_ops);
CREATE INDEX search_doc_restricted ON search_doc (ref_id) WHERE kind = 2 AND (locators[1] >> 56) = 7;
CREATE INDEX search_doc_author ON search_doc (author_id, modified_at DESC);

CREATE TABLE search_chunk (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doc_id BIGINT NOT NULL REFERENCES search_doc (id) ON DELETE CASCADE,
    kind SMALLINT NOT NULL,
    seq INTEGER NOT NULL,
    lang TEXT NOT NULL,
    body TEXT NOT NULL,
    tsv TSVECTOR NOT NULL,
    locators BIGINT[] NOT NULL,
    hash TEXT NOT NULL,
    UNIQUE (doc_id, seq)
);
CREATE INDEX search_chunk_tsv ON search_chunk USING gin (tsv);
CREATE INDEX search_chunk_locators ON search_chunk USING gin (locators);

CREATE TABLE search_outbox (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kind SMALLINT NOT NULL,
    ref_id BIGINT NOT NULL,
    op SMALLINT NOT NULL,
    lane SMALLINT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    run_after BIGINT NOT NULL,
    claimed_by TEXT,
    claimed_at BIGINT,
    last_error TEXT,
    created_at BIGINT NOT NULL
);
CREATE UNIQUE INDEX search_outbox_pending ON search_outbox (kind, ref_id, lane) WHERE claimed_by IS NULL;
CREATE INDEX search_outbox_ready ON search_outbox (lane, run_after, id) WHERE claimed_by IS NULL AND attempts < 10;
CREATE INDEX search_outbox_claimed ON search_outbox (claimed_at) WHERE claimed_by IS NOT NULL;

CREATE TABLE search_extract_cache (
    blob TEXT PRIMARY KEY,
    body TEXT NOT NULL,
    extracted_at BIGINT NOT NULL
);

CREATE TABLE search_embedding_cache (
    model TEXT NOT NULL,
    hash TEXT NOT NULL,
    dims INTEGER NOT NULL,
    vec BYTEA NOT NULL,
    created_at BIGINT NOT NULL,
    PRIMARY KEY (model, hash)
);

CREATE INDEX users_search_trgm ON users
    USING gin (lower(username || ' ' || display_name || ' ' || email) gin_trgm_ops);

CREATE FUNCTION search_touch(k SMALLINT, r BIGINT, o SMALLINT, l SMALLINT, delay INTEGER) RETURNS VOID
LANGUAGE sql AS $$
    INSERT INTO search_outbox (kind, ref_id, op, lane, run_after, created_at)
    VALUES (k, r, o, l, extract(epoch FROM clock_timestamp())::BIGINT + delay,
            extract(epoch FROM clock_timestamp())::BIGINT)
    ON CONFLICT (kind, ref_id, lane) WHERE claimed_by IS NULL DO UPDATE SET
        op = CASE WHEN search_outbox.op = 2 OR EXCLUDED.op = 2 THEN 2
                  ELSE greatest(search_outbox.op, EXCLUDED.op) END,
        run_after = least(search_outbox.run_after, EXCLUDED.run_after)
$$;

CREATE FUNCTION search_nodes_changed() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM search_touch(1::smallint, OLD.id, 2::smallint, 0::smallint, 0);
        RETURN OLD;
    END IF;
    IF NEW.parent_id IS NULL THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF NEW.is_dir
            AND (NEW.name <> OLD.name OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
                 OR NEW.trashed_at IS DISTINCT FROM OLD.trashed_at OR NEW.owner_id <> OLD.owner_id) THEN
            PERFORM search_touch(1::smallint, NEW.id, 3::smallint, 0::smallint, 0);
            RETURN NEW;
        END IF;
    END IF;
    PERFORM search_touch(1::smallint, NEW.id, 1::smallint, 0::smallint, 0);
    RETURN NEW;
END $$;
CREATE TRIGGER search_nodes_insert AFTER INSERT ON nodes
    FOR EACH ROW EXECUTE FUNCTION search_nodes_changed();
CREATE TRIGGER search_nodes_update AFTER UPDATE OF name, parent_id, blob, trashed_at, owner_id ON nodes
    FOR EACH ROW EXECUTE FUNCTION search_nodes_changed();
CREATE TRIGGER search_nodes_delete AFTER DELETE ON nodes
    FOR EACH ROW EXECUTE FUNCTION search_nodes_changed();

CREATE FUNCTION search_dav_object_changed() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    row_kind SMALLINT;
    row_id BIGINT;
    row_component TEXT;
BEGIN
    row_component := CASE WHEN TG_OP = 'DELETE' THEN OLD.component ELSE NEW.component END;
    row_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
    row_kind := CASE row_component WHEN 'VEVENT' THEN 6 WHEN 'VCARD' THEN 7 ELSE NULL END;
    IF row_kind IS NULL THEN
        RETURN NULL;
    END IF;
    PERFORM search_touch(row_kind::smallint, row_id, CASE WHEN TG_OP = 'DELETE' THEN 2 ELSE 1 END::SMALLINT::smallint, 0::smallint, 0);
    RETURN NULL;
END $$;
CREATE TRIGGER search_dav_object_changed AFTER INSERT OR UPDATE OF data, class, collection_id OR DELETE ON dav_objects
    FOR EACH ROW EXECUTE FUNCTION search_dav_object_changed();
