use crate::common::*;
use bytes::Bytes;
use sqlx::PgPool;

#[sqlx::test]
async fn sweeping_while_the_same_content_is_stored_never_loses_the_file(db: PgPool) {
    let w = world(db);
    let blobs = w.cloud.files.blobs();
    let long_ago = std::time::SystemTime::now() - std::time::Duration::from_secs(7200);
    let seed = blobs
        .store(
            futures_util::stream::iter([Ok::<_, std::io::Error>(Bytes::from("race"))]),
            None,
        )
        .await
        .unwrap();
    for _ in 0..20 {
        sqlx::query("UPDATE dead_blobs SET dead_since = 0")
            .execute(&w.db)
            .await
            .unwrap();
        std::fs::File::options()
            .write(true)
            .open(blobs.path(&seed.hash).unwrap())
            .unwrap()
            .set_modified(long_ago)
            .unwrap();
        let sweeper = {
            let files = w.cloud.files.clone();
            tokio::spawn(async move { files.sweep_blobs().await })
        };
        let stored = blobs
            .store(
                futures_util::stream::iter([Ok::<_, std::io::Error>(Bytes::from("race"))]),
                None,
            )
            .await
            .unwrap();
        sweeper.await.unwrap().unwrap();
        assert!(blobs.path(&stored.hash).unwrap().exists());
    }
}
