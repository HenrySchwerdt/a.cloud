use std::time::Instant;

use sqlx::PgPool;

use crate::kit::*;

const DOCS: i64 = 20_000;
const TARGET_MEDIAN_MS: u128 = 40;

#[sqlx::test]
async fn instant_title_search_meets_the_latency_target(db: PgPool) {
    let w = world(db);
    let alice = user(&w, "alice").await;
    let bob = user(&w, "bob").await;
    sqlx::query(
        "INSERT INTO search_doc (kind, ref_id, title, path, author_id, modified_at, locators, lang, title_tsv, indexed_at)
         SELECT 1, n, (ARRAY['Bericht','Protokoll','Rechnung','Angebot','Vertrag','Notiz','Plan','Analyse'])[n % 8 + 1] || ' ' || md5(n::text) || ' Quartal ' || (n % 97), '/gen', $1, n,
                ARRAY[(1::bigint << 56) | CASE WHEN n % 2 = 0 THEN $1 ELSE $2 END, (2::bigint << 56) | (n % 500)],
                'simple',
                to_tsvector('search_simple', (ARRAY['Bericht','Protokoll','Rechnung','Angebot','Vertrag','Notiz','Plan','Analyse'])[n % 8 + 1] || ' ' || md5(n::text) || ' Quartal ' || (n % 97)), 0
         FROM generate_series(1, $3) n",
    )
    .bind(alice)
    .bind(bob)
    .bind(DOCS)
    .execute(&w.db)
    .await
    .unwrap();
    sqlx::query("VACUUM ANALYZE search_doc")
        .execute(&w.db)
        .await
        .unwrap();
    let queries = [
        "bericht",
        "quartal 42",
        "prot",
        "5f4d",
        "quartl",
        "rechnung quartal",
    ];
    for query in queries {
        instant(&w, alice, query).await;
    }
    let mut samples: Vec<u128> = Vec::new();
    for round in 0..40 {
        let query = queries[round % queries.len()];
        let started = Instant::now();
        instant(&w, alice, query).await;
        samples.push(started.elapsed().as_millis());
    }
    samples.sort_unstable();
    let median = samples[samples.len() / 2];
    assert!(
        median <= TARGET_MEDIAN_MS,
        "median {median} ms over {samples:?}"
    );
}
