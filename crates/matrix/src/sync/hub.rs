use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::Duration;

use acloud_core::chat::{Chat, Notice, Wake};
use tokio::sync::Notify;

const RETRY: Duration = Duration::from_secs(1);

type Parked = HashMap<i64, Vec<(u64, Arc<Notify>)>>;

#[derive(Clone, Default)]
pub struct Hub {
    parked: Arc<Mutex<Parked>>,
    next: Arc<AtomicU64>,
}

pub struct Waiter {
    hub: Hub,
    user_id: i64,
    id: u64,
    notify: Arc<Notify>,
}

impl Waiter {
    pub async fn wait(&self, limit: Duration) {
        let _ = tokio::time::timeout(limit, self.notify.notified()).await;
    }
}

impl Drop for Waiter {
    fn drop(&mut self) {
        let mut parked = self
            .hub
            .parked
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        if let Some(list) = parked.get_mut(&self.user_id) {
            list.retain(|(id, _)| *id != self.id);
            if list.is_empty() {
                parked.remove(&self.user_id);
            }
        }
    }
}

impl Hub {
    pub fn register(&self, user_id: i64) -> Waiter {
        let id = self.next.fetch_add(1, Ordering::Relaxed);
        let notify = Arc::new(Notify::new());
        self.parked
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .entry(user_id)
            .or_default()
            .push((id, Arc::clone(&notify)));
        Waiter {
            hub: self.clone(),
            user_id,
            id,
            notify,
        }
    }

    fn users(&self) -> Vec<i64> {
        self.parked
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .keys()
            .copied()
            .collect()
    }

    pub fn wake(&self, user_ids: &[i64]) {
        let parked = self.parked.lock().unwrap_or_else(PoisonError::into_inner);
        for user_id in user_ids {
            for (_, notify) in parked.get(user_id).into_iter().flatten() {
                notify.notify_one();
            }
        }
    }

    pub fn wake_all(&self) {
        self.wake(&self.users());
    }

    pub fn spawn(&self, chat: Chat) {
        let hub = self.clone();
        tokio::spawn(async move { hub.run(chat).await });
    }

    async fn run(&self, chat: Chat) {
        loop {
            if let Ok(mut listener) = chat.listen().await {
                while let Ok(wake) = listener.next().await {
                    self.handle(&chat, wake).await;
                }
            }
            self.wake_all();
            tokio::time::sleep(RETRY).await;
        }
    }

    async fn handle(&self, chat: &Chat, wake: Wake) {
        let candidates = self.users();
        if candidates.is_empty() {
            return;
        }
        match wake {
            Wake::Resync | Wake::Notice(Notice::DeviceList { .. }) => self.wake(&candidates),
            Wake::Notice(Notice::ToDevice { user_id } | Notice::AccountData { user_id }) => {
                self.wake(&[user_id]);
            }
            Wake::Notice(Notice::Event { room_id, .. } | Notice::Receipt { room_id, .. }) => {
                match chat.members_among(&room_id, &candidates).await {
                    Ok(members) => self.wake(&members),
                    Err(_) => self.wake(&candidates),
                }
            }
        }
    }
}
