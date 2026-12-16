use std::time::Duration;

use acloud_core::jobs::Job;
use sqlx::PgPool;

use crate::common::world;

#[sqlx::test]
async fn a_job_runs_once_at_a_time(db: PgPool) {
    let w = world(db);
    let jobs = w.cloud.jobs.clone();
    let holder = tokio::spawn(async move {
        jobs.exclusive(Job::StorageSweep, false, async || {
            tokio::time::sleep(Duration::from_secs(30)).await;
            Ok(())
        })
        .await
    });
    tokio::time::sleep(Duration::from_millis(300)).await;

    let second = w
        .cloud
        .jobs
        .exclusive(Job::StorageSweep, false, async || Ok(1))
        .await
        .unwrap();
    let other_job = w
        .cloud
        .jobs
        .exclusive(Job::Migrations, false, async || Ok(2))
        .await
        .unwrap();

    assert_eq!(second, None);
    assert_eq!(other_job, Some(2));
    holder.abort();
}

#[sqlx::test]
async fn cancelling_the_work_releases_the_lock(db: PgPool) {
    let w = world(db);
    let jobs = w.cloud.jobs.clone();
    let holder = tokio::spawn(async move {
        jobs.exclusive(Job::StorageSweep, false, async || {
            tokio::time::sleep(Duration::from_secs(30)).await;
            Ok(())
        })
        .await
    });
    tokio::time::sleep(Duration::from_millis(300)).await;
    holder.abort();
    let _ = holder.await;
    tokio::time::sleep(Duration::from_millis(300)).await;

    let again = w
        .cloud
        .jobs
        .exclusive(Job::StorageSweep, false, async || Ok(1))
        .await
        .unwrap();

    assert_eq!(again, Some(1));
}
