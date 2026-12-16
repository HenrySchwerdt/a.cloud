use acloud_core::chat::{MemberChange, Membership};
use serde_json::json;

use crate::engine::Outgoing;
use crate::error::ApiResult;
use crate::signer::Draft;
use crate::state::Matrix;

const BATCH: i64 = 200;

impl Matrix {
    pub async fn leave_ended_accounts(&self) -> ApiResult<usize> {
        let pending = self.cloud.chat.ended_memberships(BATCH).await?;
        let ids: Vec<i64> = pending.iter().map(|(user, _)| *user).collect();
        let names = self.mxids(&ids).await?;
        let mut done = 0;
        for (user_id, room_id) in pending {
            let Some(mxid) = names.get(&user_id) else {
                continue;
            };
            let mut out = Outgoing::new(Draft {
                event_type: "m.room.member".to_owned(),
                state_key: Some(mxid.clone()),
                sender: mxid.clone(),
                content: json!({ "membership": "leave", "reason": "The account ended" }),
            });
            out.member = Some(MemberChange {
                user_id,
                membership: Membership::Leave,
            });
            match self.send_one(&room_id, out).await {
                Ok(_) => done += 1,
                Err(error) => {
                    tracing::warn!(room = %room_id, user = %mxid, error = ?error, "could not post the leave event of an ended account")
                }
            }
        }
        Ok(done)
    }
}
