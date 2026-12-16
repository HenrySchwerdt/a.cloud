#![expect(dead_code, clippy::expect_used)]

mod support;

use laravel::testing::prelude::*;

#[laravel::test(app = support::app)]
async fn the_hourly_storage_sweep_runs_to_completion(app: Application) {
    app.tick("sweep-storage").await.expect("the sweep succeeds");
}
