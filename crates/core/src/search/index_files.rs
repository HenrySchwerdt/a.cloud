use sqlx::FromRow;

use super::extract::{MAX_DOCUMENT_BYTES, is_document, is_plain};
use super::locator::{Place, locate};
use super::outbox::{Lane, Op, touch_code};
use super::store::NewDoc;
use super::text::chunks;
use super::{Kind, Search};
use crate::Result;

const CONTENT_DELAY_SECONDS: i32 = 2;

#[derive(FromRow)]
struct NodeRow {
    owner_id: i64,
    parent_id: Option<i64>,
    name: String,
    is_dir: bool,
    mime: String,
    blob: Option<String>,
    mtime: i64,
    size: i64,
    live: bool,
}

#[derive(FromRow)]
struct Ancestor {
    id: i64,
    name: String,
    parent_id: Option<i64>,
}

impl NodeRow {
    fn wants_content(&self) -> bool {
        !self.is_dir
            && self.blob.is_some()
            && self.size <= MAX_DOCUMENT_BYTES
            && (is_plain(&self.name, &self.mime) || is_document(&self.name, &self.mime))
    }
}

impl Search {
    async fn node(&self, id: i64) -> Result<Option<NodeRow>> {
        Ok(sqlx::query_as(
            "SELECT owner_id, parent_id, name, is_dir, mime, blob, mtime, size,
                    node_is_reachable(id) AS live
             FROM nodes WHERE id = $1",
        )
        .bind(id)
        .fetch_optional(&self.db)
        .await?)
    }

    async fn ancestry(&self, id: i64) -> Result<Vec<Ancestor>> {
        Ok(sqlx::query_as(
            "WITH RECURSIVE up AS (
                 SELECT id, name, parent_id, 0 AS depth FROM nodes WHERE id = $1
                 UNION ALL
                 SELECT n.id, n.name, n.parent_id, up.depth + 1 FROM nodes n
                 JOIN up ON n.id = up.parent_id WHERE up.depth < 100
             ) SELECT id, name, parent_id FROM up ORDER BY depth",
        )
        .bind(id)
        .fetch_all(&self.db)
        .await?)
    }

    pub(super) async fn index_file(&self, id: i64) -> Result<()> {
        let Some(row) = self
            .node(id)
            .await?
            .filter(|row| row.live && row.parent_id.is_some())
        else {
            return self.drop_doc(Kind::File, id).await;
        };
        let up = self.ancestry(id).await?;
        let mut path = String::new();
        for folder in up.iter().skip(1).filter(|a| a.parent_id.is_some()).rev() {
            path.push('/');
            path.push_str(&folder.name);
        }
        let mut locators: Vec<i64> = up.iter().map(|a| locate(Place::Node, a.id)).collect();
        locators.push(locate(Place::Home, row.owner_id));
        let doc_id = self
            .store_doc(&NewDoc {
                kind: Kind::File,
                ref_id: id,
                title: row.name.clone(),
                path,
                author_id: Some(row.owner_id),
                modified_at: row.mtime,
                locators,
            })
            .await?;
        let indexed: Option<String> =
            sqlx::query_scalar("SELECT content_key FROM search_doc WHERE id = $1")
                .bind(doc_id)
                .fetch_one(&self.db)
                .await?;
        if row.wants_content() && indexed != row.blob {
            let mut connection = self.db.acquire().await?;
            touch_code(
                &mut connection,
                Kind::File.code(),
                id,
                Op::Upsert,
                Lane::Slow,
                CONTENT_DELAY_SECONDS,
            )
            .await?;
        }
        Ok(())
    }

    pub(super) async fn index_file_content(&self, id: i64) -> Result<()> {
        self.index_file(id).await?;
        let Some(row) = self
            .node(id)
            .await?
            .filter(|row| row.live && row.wants_content())
        else {
            return Ok(());
        };
        let Some(blob) = row.blob.as_deref() else {
            return Ok(());
        };
        let Some((doc_id, locators)) = self.doc_locators(Kind::File, id).await? else {
            return Ok(());
        };
        let text = self.text_of_blob(blob, &row.name, &row.mime).await?;
        let bodies = text.map(|text| chunks(&text)).unwrap_or_default();
        self.store_chunks(doc_id, Kind::File, &locators, &bodies)
            .await?;
        self.set_content_key(doc_id, Some(blob)).await
    }

    pub(super) async fn doc_locators(
        &self,
        kind: Kind,
        ref_id: i64,
    ) -> Result<Option<(i64, Vec<i64>)>> {
        Ok(
            sqlx::query_as("SELECT id, locators FROM search_doc WHERE kind = $1 AND ref_id = $2")
                .bind(kind.code())
                .bind(ref_id)
                .fetch_optional(&self.db)
                .await?,
        )
    }

    pub(super) async fn expand_files(&self, id: i64) -> Result<()> {
        sqlx::query(
            "WITH RECURSIVE d AS (
                 SELECT id FROM nodes WHERE parent_id = $1
                 UNION ALL
                 SELECT n.id FROM nodes n JOIN d ON n.parent_id = d.id
             ) SELECT search_touch(1::smallint, id, 1::smallint, 0::smallint, 0) FROM d",
        )
        .bind(id)
        .execute(&self.db)
        .await?;
        self.index_file(id).await
    }
}
