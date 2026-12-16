use acloud_core::chat::Chat;

use crate::error::{ApiError, ApiResult};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Positions {
    pub events: i64,
    pub ephemeral: i64,
    pub to_device: i64,
    pub device_lists: i64,
    pub typing: i64,
}

impl Positions {
    pub fn encode(&self) -> String {
        format!(
            "s{}_{}_{}_{}_{}",
            self.events, self.ephemeral, self.to_device, self.device_lists, self.typing
        )
    }

    pub fn parse(token: &str) -> ApiResult<Self> {
        let unknown = || {
            ApiError::new(
                axum::http::StatusCode::BAD_REQUEST,
                "M_UNKNOWN_POS",
                "Unknown sync position",
            )
        };
        let rest = token.strip_prefix('s').ok_or_else(unknown)?;
        let parts: Vec<i64> = rest
            .split('_')
            .map(|part| part.parse().map_err(|_| unknown()))
            .collect::<Result<_, _>>()?;
        match parts.as_slice() {
            [events, ephemeral, to_device, device_lists, typing] => Ok(Self {
                events: *events,
                ephemeral: *ephemeral,
                to_device: *to_device,
                device_lists: *device_lists,
                typing: *typing,
            }),
            _ => Err(unknown()),
        }
    }

    pub async fn current(chat: &Chat, to_device: i64, typing: i64) -> ApiResult<Self> {
        Ok(Self {
            events: chat.max_stream_pos().await?,
            ephemeral: chat.max_ephemeral_pos().await?,
            to_device,
            device_lists: chat.max_device_list_pos().await?,
            typing,
        })
    }
}
