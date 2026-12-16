use acloud_core::Cloud;
use acloud_matrix::{ClientAddress, MatrixConfig};
use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::Value;
use sqlx::PgPool;
use tempfile::TempDir;
use tower::ServiceExt;

pub struct Harness {
    pub app: Router,
    pub cloud: Cloud,
    pub db: PgPool,
    _dir: TempDir,
}

pub struct Reply {
    pub status: StatusCode,
    pub body: Value,
}

pub fn config(livekit: Option<&str>) -> MatrixConfig {
    MatrixConfig {
        public_url: "https://chat.example".to_owned(),
        livekit_url: livekit.map(str::to_owned),
    }
}

impl Harness {
    pub async fn new(db: PgPool) -> Self {
        Self::with(db, None).await
    }

    pub async fn with(db: PgPool, livekit: Option<&str>) -> Self {
        let dir = tempfile::tempdir().unwrap();
        let cloud = Cloud::with_pool(db.clone(), dir.path()).unwrap();
        let app = acloud_matrix::router(cloud.clone(), config(livekit));
        Self {
            app,
            cloud,
            db,
            _dir: dir,
        }
    }

    pub async fn call(
        &self,
        method: &str,
        path: &str,
        token: Option<&str>,
        body: Option<Value>,
    ) -> Reply {
        let mut builder = Request::builder()
            .method(method)
            .uri(path)
            .extension(ClientAddress("203.0.113.7".to_owned()));
        if let Some(token) = token {
            builder = builder.header("authorization", format!("Bearer {token}"));
        }
        let body = body.map_or_else(Body::empty, |value| Body::from(value.to_string()));
        let response = self
            .app
            .clone()
            .oneshot(builder.body(body).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        let body = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
        Reply { status, body }
    }
}
