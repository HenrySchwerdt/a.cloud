use super::Iam;
use super::catalogue::{self, RoleDef};
use super::model::{Kind, Ladder, Resource};
use crate::Result;

#[derive(Clone, Copy, Debug)]
pub struct Held {
    pub role: Option<&'static RoleDef>,
    pub container: Option<Resource>,
}

impl Held {
    pub const NONE: Self = Self {
        role: None,
        container: None,
    };

    pub fn wiki(rank: i32, space: i64) -> Self {
        Self {
            role: catalogue::role_at(Ladder::Wiki, rank),
            container: Some(Resource::space(space)),
        }
    }

    pub fn project(level: i32) -> Self {
        Self {
            role: catalogue::role_at(Ladder::Projects, level),
            container: None,
        }
    }

    pub fn site(is_admin: bool) -> Self {
        let level = if is_admin { 2 } else { 1 };
        Self {
            role: catalogue::role_at(Ladder::Site, level),
            container: None,
        }
    }
}

impl Iam {
    pub async fn held(&self, user: i64, resource: Resource) -> Result<Held> {
        match resource.kind {
            Kind::System => self.held_site(user).await,
            Kind::Space => {
                let rank: i32 = sqlx::query_scalar("SELECT wiki_space_role($1, $2)")
                    .bind(resource.id)
                    .bind(user)
                    .fetch_one(&self.db)
                    .await?;
                Ok(Held::wiki(rank, resource.id))
            }
            Kind::Page => self.held_page(user, resource.id).await,
            Kind::Project => {
                let level: i32 = sqlx::query_scalar("SELECT project_role($1, $2)")
                    .bind(user)
                    .bind(resource.id)
                    .fetch_one(&self.db)
                    .await?;
                Ok(Held::project(level))
            }
        }
    }

    async fn held_site(&self, user: i64) -> Result<Held> {
        let admin: Option<bool> = sqlx::query_scalar("SELECT is_admin FROM users WHERE id = $1")
            .bind(user)
            .fetch_optional(&self.db)
            .await?;
        Ok(admin.map_or(Held::NONE, Held::site))
    }

    async fn held_page(&self, user: i64, page: i64) -> Result<Held> {
        let found: Option<(i64, Option<i32>)> =
            sqlx::query_as("SELECT space_id, wiki_page_role(id, $2) FROM wiki_pages WHERE id = $1")
                .bind(page)
                .bind(user)
                .fetch_optional(&self.db)
                .await?;
        Ok(match found {
            Some((space, rank)) => Held::wiki(rank.unwrap_or(0), space),
            None => Held::NONE,
        })
    }
}
