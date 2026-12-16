use acloud_api as api;
use acloud_core::Cloud;
use acloud_core::files::Place;

fn view(place: &Place) -> api::FilePlace {
    match place {
        Place::Root => api::FilePlace {
            kind: api::PlaceKind::Root,
            id: None,
            name: String::new(),
        },
        Place::Shared => api::FilePlace {
            kind: api::PlaceKind::Shared,
            id: None,
            name: String::new(),
        },
        Place::Folder { id, name } => api::FilePlace {
            kind: api::PlaceKind::Folder,
            id: Some(*id),
            name: name.clone(),
        },
        Place::Team { id, name } => api::FilePlace {
            kind: api::PlaceKind::Team,
            id: Some(*id),
            name: name.clone(),
        },
    }
}

pub async fn fill(cloud: &Cloud, user_id: i64, entries: &mut [api::FileEntry]) {
    let ids: Vec<i64> = entries.iter().map(|entry| entry.id).collect();
    let places = match cloud.files.places(user_id, &ids).await {
        Ok(found) => found,
        Err(error) => {
            tracing::warn!(%error, "the places of files could not be read");
            return;
        }
    };
    for entry in entries {
        entry.place = places.get(&entry.id).map(view);
    }
}
