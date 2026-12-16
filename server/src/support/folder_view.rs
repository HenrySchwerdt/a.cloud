use acloud_api as api;
use acloud_core::files::paging::PageQuery;
use acloud_core::{Cloud, Error, Result};

use super::views;

pub async fn folder_view(
    cloud: &Cloud,
    user_id: i64,
    folder_id: i64,
    query: &PageQuery,
) -> Result<api::FolderView> {
    let folder = cloud.files.find(user_id, folder_id).await?;
    if !folder.node.is_dir {
        return Err(Error::NotFound);
    }
    let crumbs = cloud.files.crumbs(user_id, folder_id).await?;
    let window = cloud
        .files
        .children_window(user_id, folder_id, query)
        .await?;

    Ok(api::FolderView {
        folder: views::file_entry(&folder),
        crumbs: crumbs
            .into_iter()
            .map(|crumb| api::Crumb {
                id: crumb.id,
                name: crumb.name,
            })
            .collect(),
        entries: views::file_entries(&window.entries),
        total: window.total,
        folders: window.folders,
        next: window.next,
    })
}
