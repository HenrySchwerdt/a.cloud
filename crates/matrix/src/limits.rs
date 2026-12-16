use std::time::Duration;

use acloud_core::throttle::Throttle;

use crate::error::{ApiError, ApiResult};

const MINUTE: Duration = Duration::from_secs(60);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Bucket {
    Login,
    Send,
    Invite,
    KeyClaim,
    KeyUpload,
    Typing,
    Receipt,
    ToDevice,
    CreateRoom,
    Upload,
}

#[derive(Clone)]
pub struct Limits {
    login: Throttle,
    send: Throttle,
    invite: Throttle,
    key_claim: Throttle,
    key_upload: Throttle,
    typing: Throttle,
    receipt: Throttle,
    to_device: Throttle,
    create_room: Throttle,
    upload: Throttle,
}

impl Limits {
    pub fn new() -> Self {
        Self {
            login: Throttle::new(10, MINUTE),
            send: Throttle::new(300, MINUTE),
            invite: Throttle::new(60, MINUTE),
            key_claim: Throttle::new(120, MINUTE),
            key_upload: Throttle::new(60, MINUTE),
            typing: Throttle::new(120, MINUTE),
            receipt: Throttle::new(600, MINUTE),
            to_device: Throttle::new(600, MINUTE),
            create_room: Throttle::new(30, MINUTE),
            upload: Throttle::new(60, MINUTE),
        }
    }

    const fn throttle(&self, bucket: Bucket) -> &Throttle {
        match bucket {
            Bucket::Login => &self.login,
            Bucket::Send => &self.send,
            Bucket::Invite => &self.invite,
            Bucket::KeyClaim => &self.key_claim,
            Bucket::KeyUpload => &self.key_upload,
            Bucket::Typing => &self.typing,
            Bucket::Receipt => &self.receipt,
            Bucket::ToDevice => &self.to_device,
            Bucket::CreateRoom => &self.create_room,
            Bucket::Upload => &self.upload,
        }
    }

    pub fn hit(&self, bucket: Bucket, key: &str) -> ApiResult<()> {
        let throttle = self.throttle(bucket);
        throttle.check(key).map_err(|_| ApiError::limited(5000))?;
        throttle.record_failure(key);
        Ok(())
    }

    pub fn is_blocked(&self, bucket: Bucket, key: &str) -> bool {
        self.throttle(bucket).check(key).is_err()
    }

    pub fn fail(&self, bucket: Bucket, key: &str) {
        self.throttle(bucket).record_failure(key);
    }
}

impl Default for Limits {
    fn default() -> Self {
        Self::new()
    }
}
