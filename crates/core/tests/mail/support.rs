use acloud_core::Cloud;
use acloud_core::mail::{AppendOptions, Appended, Role};
use bytes::Bytes;
use futures_util::TryStreamExt;
use sqlx::PgPool;
use tempfile::TempDir;

pub struct World {
    pub cloud: Cloud,
    pub db: PgPool,
    pub _dir: TempDir,
}

pub fn world(db: PgPool) -> World {
    let dir = tempfile::tempdir().unwrap();
    let cloud = Cloud::with_pool(db.clone(), dir.path()).unwrap();
    World {
        cloud,
        db,
        _dir: dir,
    }
}

pub async fn user(world: &World, username: &str) -> i64 {
    let hash = bcrypt::hash("correct horse battery", 4).unwrap();
    let id: i64 = sqlx::query_scalar(
        "INSERT INTO users (username, display_name, password, created_at) VALUES ($1, $1, $2, 0) RETURNING id",
    )
    .bind(username)
    .bind(hash)
    .fetch_one(&world.db)
    .await
    .unwrap();
    sqlx::query(
        "INSERT INTO nodes (owner_id, name, is_dir, mime, etag, mtime, created_at) \
         VALUES ($1, '', TRUE, 'httpd/unix-directory', fresh_etag(), 0, 0)",
    )
    .bind(id)
    .execute(&world.db)
    .await
    .unwrap();
    id
}

pub fn raw(subject: &str, from: &str, to: &str, body: &str) -> Bytes {
    Bytes::from(format!(
        "From: {from}\r\nTo: {to}\r\nSubject: {subject}\r\nMessage-ID: <{}@test.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\n{body}\r\n",
        acloud_core::secret::random_token(12).to_lowercase()
    ))
}

pub fn simple(subject: &str) -> Bytes {
    raw(
        subject,
        "Ann <ann@sender.example>",
        "bob@here.example",
        "hello there",
    )
}

pub async fn inbox(world: &World, user: i64) -> i64 {
    world
        .cloud
        .mail
        .mailbox_by_role(user, Role::Inbox)
        .await
        .unwrap()
        .id
}

pub async fn put(world: &World, user: i64, mailbox: i64, subject: &str) -> Appended {
    world
        .cloud
        .mail
        .append(user, mailbox, simple(subject), AppendOptions::default())
        .await
        .unwrap()
}

pub fn count_blob_files(world: &World) -> usize {
    let root = world._dir.path().join("blobs");
    let mut count = 0;
    let mut stack = vec![root];
    while let Some(dir) = stack.pop() {
        for entry in std::fs::read_dir(dir).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                stack.push(path);
            } else {
                count += 1;
            }
        }
    }
    count
}

pub async fn blob_bytes(world: &World, hash: &str) -> Vec<u8> {
    let stream = world
        .cloud
        .files
        .blobs()
        .read(hash, 0, u64::MAX)
        .await
        .unwrap();
    let chunks: Vec<Bytes> = stream.try_collect().await.unwrap();
    chunks.concat()
}
