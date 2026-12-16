use acloud_api::{IssueDetailView, IssueFilterView, ProjectConfigView, ProjectView};
use acloud_core::{Cloud, Error as CoreError};

use crate::http::Result;
use crate::support::calendar_views::convert;

pub struct Frame {
    pub project: ProjectView,
    pub config: ProjectConfigView,
    pub issue: Option<IssueDetailView>,
    pub projects: Vec<ProjectView>,
    pub filters: Vec<IssueFilterView>,
}

pub async fn resolve(cloud: &Cloud, user: i64, reference: &str) -> Result<i64> {
    if !reference.is_empty() && reference.bytes().all(|b| b.is_ascii_digit()) {
        let id: i64 = reference.parse().map_err(|_| CoreError::NotFound)?;
        cloud.projects.role(user, id).await?.ok_or(CoreError::NotFound)?;
        return Ok(id);
    }
    Ok(cloud.projects.project_of_key(user, reference).await?)
}

pub async fn sidebar(cloud: &Cloud, user: i64) -> Result<(Vec<ProjectView>, Vec<IssueFilterView>)> {
    let projects = cloud.projects.directory(user, "", false).await?;
    let filters = cloud.projects.filters(user).await?;
    Ok((convert(&projects)?, convert(&filters)?))
}

pub async fn issue_on_panel(
    cloud: &Cloud,
    user: i64,
    key: Option<&str>,
) -> Result<Option<IssueDetailView>> {
    let Some(key) = key.filter(|k| !k.is_empty()) else {
        return Ok(None);
    };
    let Ok(id) = cloud.projects.issue_by_key(user, key).await else {
        return Ok(None);
    };
    let detail = cloud.projects.issue(user, id).await?;
    cloud.projects.viewed(user, id).await?;
    Ok(Some(convert(&detail)?))
}

pub async fn frame(cloud: &Cloud, user: i64, reference: &str, panel: Option<&str>) -> Result<Frame> {
    let id = resolve(cloud, user, reference).await?;
    let project = convert(&cloud.projects.project(user, id).await?)?;
    let config = convert(&cloud.projects.config(user, id).await?)?;
    let issue = issue_on_panel(cloud, user, panel).await?;
    let (projects, filters) = sidebar(cloud, user).await?;
    Ok(Frame { project, config, issue, projects, filters })
}
