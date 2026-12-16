DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_available_extension_versions
        WHERE name = 'vector' AND string_to_array(version, '.')::INT[] >= ARRAY[0, 8, 0]
    ) THEN
        CREATE EXTENSION IF NOT EXISTS vector;
        CREATE TABLE search_chunk_vec (
            chunk_id BIGINT PRIMARY KEY REFERENCES search_chunk (id) ON DELETE CASCADE,
            model TEXT NOT NULL,
            locators BIGINT[] NOT NULL,
            emb halfvec(384) NOT NULL
        );
        CREATE INDEX search_chunk_vec_hnsw ON search_chunk_vec USING hnsw (emb halfvec_cosine_ops);
        CREATE INDEX search_chunk_vec_locators ON search_chunk_vec USING gin (locators);
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'vector search tables skipped: %', SQLERRM;
END $$;
