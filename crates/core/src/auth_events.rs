use std::time::Duration;

use sqlx::PgPool;
use sqlx::postgres::PgListener;

use crate::users::Users;

const CHANNEL: &str = "acloud_auth";
const RETRY: Duration = Duration::from_secs(1);

pub(crate) fn listen(db: PgPool, users: Users) {
    if let Ok(runtime) = tokio::runtime::Handle::try_current() {
        runtime.spawn(run(db, users));
    }
}

async fn run(db: PgPool, users: Users) {
    while !db.is_closed() {
        if let Ok(mut listener) = PgListener::connect_with(&db).await
            && listener.listen(CHANNEL).await.is_ok()
        {
            users.invalidate();
            while listener.recv().await.is_ok() {
                users.invalidate();
            }
        }
        users.invalidate();
        tokio::time::sleep(RETRY).await;
    }
}
