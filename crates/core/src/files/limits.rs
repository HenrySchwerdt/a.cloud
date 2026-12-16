use sqlx::PgConnection;

use crate::{Error, Result};

pub(crate) const MAX_DEPTH: i64 = 100;
pub(crate) const MAX_COPY_NODES: i64 = 50_000;
pub(crate) const DEFAULT_MAX_NODES: i64 = 5_000_000;

const DEPTH: &str = include_str!("../../sql/files/depth_of.sql");

const HEIGHT: &str = include_str!("../../sql/files/height_of.sql");

const TREE_SIZE: &str = include_str!("../../sql/files/tree_size.sql");

const NODE_ROOM: &str = include_str!("../../sql/files/node_room.sql");

pub(crate) async fn depth_of(conn: &mut PgConnection, node_id: i64) -> Result<i64> {
    Ok(sqlx::query_scalar(DEPTH)
        .bind(node_id)
        .fetch_one(conn)
        .await?)
}

pub(crate) async fn require_depth(
    conn: &mut PgConnection,
    parent_id: i64,
    height: i64,
) -> Result<()> {
    let depth = depth_of(conn, parent_id).await?;
    if depth + 1 + height > MAX_DEPTH {
        return Err(Error::invalid("name", "folders are nested too deeply"));
    }
    Ok(())
}

pub(crate) async fn require_subtree_depth(
    conn: &mut PgConnection,
    parent_id: i64,
    source_id: i64,
) -> Result<()> {
    let height: i64 = sqlx::query_scalar(HEIGHT)
        .bind(source_id)
        .bind(MAX_DEPTH)
        .fetch_one(&mut *conn)
        .await?;
    require_depth(conn, parent_id, height).await
}

pub(crate) async fn tree_size(conn: &mut PgConnection, node_id: i64, cap: i64) -> Result<i64> {
    Ok(sqlx::query_scalar(TREE_SIZE)
        .bind(node_id)
        .bind(cap + 1)
        .fetch_one(conn)
        .await?)
}

pub(crate) async fn require_node_room(
    conn: &mut PgConnection,
    owner_id: i64,
    extra: i64,
) -> Result<()> {
    let (count, max): (i64, i64) = sqlx::query_as(NODE_ROOM)
        .bind(owner_id)
        .bind(DEFAULT_MAX_NODES)
        .fetch_one(conn)
        .await?;
    if count.saturating_add(extra) > max {
        return Err(Error::QuotaExceeded);
    }
    Ok(())
}
