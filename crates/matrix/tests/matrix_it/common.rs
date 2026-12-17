use acloud_core::Cloud;
use acloud_core::users::NewUser;
use acloud_matrix::{ClientAddress, MatrixConfig};
use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::Value;
use sqlx::PgPool;
use tempfile::TempDir;
use tower::ServiceExt;

pub const PASSWORD: &str = "correct horse battery";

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
        rtc_focus_url: livekit.map(str::to_owned),
        push_allow_local: true,
        thumbnailer: None,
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
        let harness = Self {
            app,
            cloud,
            db,
            _dir: dir,
        };
        harness.admin().await;
        harness
    }

    async fn admin(&self) {
        self.cloud
            .users
            .create(NewUser {
                username: "root".to_owned(),
                display_name: "root".to_owned(),
                email: None,
                password: PASSWORD.to_owned(),
                is_admin: true,
                quota_bytes: None,
            })
            .await
            .unwrap();
    }

    pub fn replica(&self) -> Self {
        let dir = tempfile::tempdir().unwrap();
        let cloud = Cloud::with_pool(self.db.clone(), dir.path()).unwrap();
        Self {
            app: acloud_matrix::router(cloud.clone(), config(None)),
            cloud,
            db: self.db.clone(),
            _dir: dir,
        }
    }

    pub async fn member(&self, name: &str) -> i64 {
        self.cloud
            .users
            .create(NewUser {
                username: name.to_owned(),
                display_name: name.to_owned(),
                email: None,
                password: PASSWORD.to_owned(),
                is_admin: false,
                quota_bytes: None,
            })
            .await
            .unwrap()
            .id
    }

    pub async fn login(&self, name: &str) -> String {
        let reply = self
            .call(
                "POST",
                "/_matrix/client/v3/login",
                None,
                Some(serde_json::json!({
                    "type": "m.login.password",
                    "identifier": { "type": "m.id.user", "user": name },
                    "password": PASSWORD,
                })),
            )
            .await;
        assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
        reply.body["access_token"].as_str().unwrap().to_owned()
    }

    pub async fn dm(&self, token: &str, invite: &str) -> String {
        let reply = self
            .call(
                "POST",
                "/_matrix/client/v3/createRoom",
                Some(token),
                Some(serde_json::json!({
                    "is_direct": true, "invite": [invite], "preset": "trusted_private_chat",
                })),
            )
            .await;
        assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
        reply.body["room_id"].as_str().unwrap().to_owned()
    }

    pub async fn group(&self, token: &str, name: &str, invite: &[&str]) -> String {
        let reply = self
            .call(
                "POST",
                "/_matrix/client/v3/createRoom",
                Some(token),
                Some(serde_json::json!({
                    "name": name, "invite": invite,
                })),
            )
            .await;
        assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
        reply.body["room_id"].as_str().unwrap().to_owned()
    }

    pub async fn join(&self, token: &str, room: &str) {
        let path = format!("/_matrix/client/v3/rooms/{room}/join");
        let reply = self
            .call("POST", &path, Some(token), Some(serde_json::json!({})))
            .await;
        assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
    }

    pub async fn say(&self, token: &str, room: &str, text: &str) -> String {
        let txn = acloud_core::secret::random_token(12);
        let path = format!("/_matrix/client/v3/rooms/{room}/send/m.room.message/{txn}");
        let reply = self
            .call(
                "PUT",
                &path,
                Some(token),
                Some(serde_json::json!({ "msgtype": "m.text", "body": text })),
            )
            .await;
        assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
        reply.body["event_id"].as_str().unwrap().to_owned()
    }

    pub async fn sync(&self, token: &str, since: Option<&str>, timeout: u64) -> Value {
        let mut path = format!("/_matrix/client/v3/sync?timeout={timeout}");
        if let Some(since) = since {
            path.push_str(&format!("&since={since}"));
        }
        let reply = self.call("GET", &path, Some(token), None).await;
        assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
        reply.body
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
