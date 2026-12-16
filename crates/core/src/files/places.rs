use std::collections::HashMap;

use super::Files;
use crate::Result;
use crate::secret::unix_now;

const PLACES: &str = "SELECT n.id, p.id, p.name, (p.parent_id IS NULL AND p.owner_id = $1),
            CASE WHEN p.owner_id = $1 THEN 31 ELSE share_bits($1, p.id, $2) END, tf.name
     FROM nodes n
     JOIN nodes p ON p.id = n.parent_id
     LEFT JOIN team_folders tf ON tf.node_id = p.id AND tf.deleted_at IS NULL
     WHERE n.id = ANY($3)";

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Place {
    Root,
    Folder { id: i64, name: String },
    Team { id: i64, name: String },
    Shared,
}

type Row = (i64, i64, String, bool, i32, Option<String>);

fn place_of(row: Row) -> (i64, Place) {
    let (node, parent, name, is_root, bits, team) = row;
    let place = if bits == 0 {
        Place::Shared
    } else if is_root {
        Place::Root
    } else if let Some(team_name) = team {
        Place::Team {
            id: parent,
            name: team_name,
        }
    } else {
        Place::Folder { id: parent, name }
    };

    (node, place)
}

impl Files {
    pub async fn places(&self, user_id: i64, node_ids: &[i64]) -> Result<HashMap<i64, Place>> {
        if node_ids.is_empty() {
            return Ok(HashMap::new());
        }
        let rows: Vec<Row> = sqlx::query_as(PLACES)
            .bind(user_id)
            .bind(unix_now())
            .bind(node_ids)
            .fetch_all(&self.db)
            .await?;

        Ok(rows.into_iter().map(place_of).collect())
    }
}
