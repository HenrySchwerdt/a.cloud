use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use ts_rs::{Config, ExportError, TS};

use crate::office::DocNode;
use crate::projects::*;
use crate::projects_more::*;

mod nullable {
    use serde::{Deserialize, Deserializer, Serialize, Serializer};

    pub fn serialize<S, T>(value: &Option<Option<T>>, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: Serializer,
        T: Serialize,
    {
        match value {
            Some(inner) => inner.serialize(serializer),
            None => serializer.serialize_none(),
        }
    }

    pub fn deserialize<'de, D, T>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
    where
        D: Deserializer<'de>,
        T: Deserialize<'de>,
    {
        Option::<T>::deserialize(deserializer).map(Some)
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct CreateProjectRequest {
    pub key: String,
    pub name: String,
    pub kind: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub lead_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProjectRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub lead_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub archived: Option<bool>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct ProjectMemberRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub user_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub group_id: Option<i64>,
    pub role: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct ProjectStarRequest {
    pub starred: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct ColumnRequest {
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub wip_limit: Option<i32>,
    #[ts(type = "number[]")]
    pub status_ids: Vec<i64>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(tag = "action", rename_all = "camelCase")]
pub enum ProjectConfigChange {
    #[serde(rename_all = "camelCase")]
    AddStatus { name: String, category: String },
    #[serde(rename_all = "camelCase")]
    RenameStatus {
        #[ts(type = "number")]
        id: i64,
        name: String,
        category: String,
    },
    #[serde(rename_all = "camelCase")]
    DeleteStatus {
        #[ts(type = "number")]
        id: i64,
    },
    #[serde(rename_all = "camelCase")]
    AddTransition {
        name: String,
        #[ts(type = "number | null")]
        from_status_id: Option<i64>,
        #[ts(type = "number")]
        to_status_id: i64,
    },
    #[serde(rename_all = "camelCase")]
    RemoveTransition {
        #[ts(type = "number")]
        id: i64,
    },
    #[serde(rename_all = "camelCase")]
    SetColumns { columns: Vec<ColumnRequest> },
    #[serde(rename_all = "camelCase")]
    AddType {
        name: String,
        icon: String,
        color: String,
        level: i32,
    },
    #[serde(rename_all = "camelCase")]
    DeleteType {
        #[ts(type = "number")]
        id: i64,
    },
    #[serde(rename_all = "camelCase")]
    AddComponent { name: String },
    #[serde(rename_all = "camelCase")]
    DeleteComponent {
        #[ts(type = "number")]
        id: i64,
    },
    #[serde(rename_all = "camelCase")]
    AddVersion {
        name: String,
        release_date: Option<String>,
    },
    #[serde(rename_all = "camelCase")]
    ReleaseVersion {
        #[ts(type = "number")]
        id: i64,
        released: bool,
    },
    #[serde(rename_all = "camelCase")]
    DeleteVersion {
        #[ts(type = "number")]
        id: i64,
    },
    #[serde(rename_all = "camelCase")]
    AddField {
        name: String,
        kind: String,
        options: Vec<String>,
    },
    #[serde(rename_all = "camelCase")]
    DeleteField {
        #[ts(type = "number")]
        id: i64,
    },
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct CreateIssueRequest {
    #[ts(type = "number")]
    pub type_id: i64,
    pub summary: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<DocNode>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub assignee_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub parent_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub sprint_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub status_id: Option<i64>,
    #[serde(default)]
    pub labels: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub due_date: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub points: Option<f64>,
    #[serde(default)]
    #[ts(type = "number[]")]
    pub component_ids: Vec<i64>,
    #[serde(default)]
    #[ts(type = "number[]")]
    pub version_ids: Vec<i64>,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct IssuePatchRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub summary: Option<String>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "DocNode | null")]
    pub description: Option<Option<DocNode>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub type_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i32>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "number | null")]
    pub assignee_id: Option<Option<i64>>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "number | null")]
    pub parent_id: Option<Option<i64>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub labels: Option<Vec<String>>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "string | null")]
    pub start_date: Option<Option<String>>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "string | null")]
    pub due_date: Option<Option<String>>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "number | null")]
    pub points: Option<Option<f64>>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "number | null")]
    pub original_estimate: Option<Option<i32>>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "number | null")]
    pub remaining_estimate: Option<Option<i32>>,
    #[ts(type = "number[]")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub component_ids: Option<Vec<i64>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number[]")]
    pub version_ids: Option<Vec<i64>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "Record<string, JsonValue | null>")]
    pub values: Option<BTreeMap<String, Option<Value>>>,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct MoveIssueRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub status_id: Option<i64>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "number | null")]
    pub sprint_id: Option<Option<i64>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub before_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub after_id: Option<i64>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct CommentRequest {
    pub body: DocNode,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct IssueLinkRequest {
    pub issue: String,
    pub kind: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AttachRequest {
    #[ts(type = "number")]
    pub node_id: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct WatchRequest {
    pub watching: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct CreateSprintRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct UpdateSprintRequest {
    pub name: String,
    pub goal: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct StartSprintRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    pub goal: String,
    #[ts(type = "number")]
    pub starts_at: i64,
    #[ts(type = "number")]
    pub ends_at: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct CompleteSprintRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub move_to: Option<i64>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct SaveFilterRequest {
    pub name: String,
    pub query: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct ShareFilterRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub user_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub group_id: Option<i64>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts", optional_fields)]
#[serde(rename_all = "camelCase")]
pub struct BulkIssuesRequest {
    #[ts(type = "number[]")]
    pub ids: Vec<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub patch: Option<IssuePatchRequest>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "number")]
    pub status_id: Option<i64>,
    #[serde(default, with = "nullable", skip_serializing_if = "Option::is_none")]
    #[ts(type = "number | null")]
    pub sprint_id: Option<Option<i64>>,
    #[serde(default)]
    pub delete: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct BulkResult {
    #[ts(type = "number")]
    pub changed: i64,
    #[ts(type = "number")]
    pub failed: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct IssueCreated {
    pub key: String,
    #[ts(type = "number")]
    pub id: i64,
}

pub fn export_projects_types(config: &Config) -> Result<(), ExportError> {
    ProjectView::export_all(config)?;
    ProjectConfigView::export_all(config)?;
    IssueDetailView::export_all(config)?;
    BoardView::export_all(config)?;
    BacklogView::export_all(config)?;
    IssuePage::export_all(config)?;
    IssueSearchHits::export_all(config)?;
    IssueFilterView::export_all(config)?;
    IssueFilterShareView::export_all(config)?;
    IssueNoticeView::export_all(config)?;
    ProjectWorkView::export_all(config)?;
    ProjectReportView::export_all(config)?;
    MentionPerson::export_all(config)?;
    CreateProjectRequest::export_all(config)?;
    UpdateProjectRequest::export_all(config)?;
    ProjectMemberRequest::export_all(config)?;
    ProjectStarRequest::export_all(config)?;
    ProjectConfigChange::export_all(config)?;
    CreateIssueRequest::export_all(config)?;
    IssuePatchRequest::export_all(config)?;
    MoveIssueRequest::export_all(config)?;
    CommentRequest::export_all(config)?;
    IssueLinkRequest::export_all(config)?;
    AttachRequest::export_all(config)?;
    WatchRequest::export_all(config)?;
    CreateSprintRequest::export_all(config)?;
    UpdateSprintRequest::export_all(config)?;
    StartSprintRequest::export_all(config)?;
    CompleteSprintRequest::export_all(config)?;
    SaveFilterRequest::export_all(config)?;
    ShareFilterRequest::export_all(config)?;
    BulkIssuesRequest::export_all(config)?;
    BulkResult::export_all(config)?;
    IssueCreated::export_all(config)?;
    SprintView::export_all(config)?;
    Ok(())
}
