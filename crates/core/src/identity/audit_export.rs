use super::audit::{Audit, AuditEvent};
use super::audit_search::AuditFilter;
use crate::{Error, Result};

const BATCH: i64 = 500;
const MAX_ROWS: usize = 100_000;
const HEADER: [&str; 10] = [
    "id",
    "time",
    "actor",
    "action",
    "outcome",
    "object_type",
    "object_id",
    "object_label",
    "ip",
    "details",
];

pub fn safe_cell(text: &str) -> String {
    if text.starts_with(['=', '+', '-', '@', '\t', '\r']) {
        format!("'{text}")
    } else {
        text.to_owned()
    }
}

fn row(event: &AuditEvent) -> [String; 10] {
    let details = event
        .details
        .0
        .iter()
        .map(|(key, value)| format!("{key}={value}"))
        .collect::<Vec<_>>()
        .join("; ");
    [
        event.id.to_string(),
        event.at.to_string(),
        safe_cell(&event.actor_name),
        safe_cell(&event.action),
        safe_cell(&event.outcome),
        safe_cell(&event.object_type),
        safe_cell(&event.object_id),
        safe_cell(&event.object_label),
        safe_cell(&event.ip),
        safe_cell(&details),
    ]
}

impl Audit {
    pub async fn export_csv(&self, filter: &AuditFilter) -> Result<Vec<u8>> {
        let mut writer = csv::Writer::from_writer(Vec::new());
        writer
            .write_record(HEADER)
            .map_err(|error| Error::invalid("export", error.to_string()))?;
        let mut cursor = AuditFilter {
            before_id: filter.before_id,
            ..filter.clone()
        };
        let mut written = 0;
        while written < MAX_ROWS {
            let events = self.search(&cursor, BATCH).await?;
            let Some(last) = events.last() else { break };
            cursor.before_id = Some(last.id);
            for event in &events {
                writer
                    .write_record(row(event))
                    .map_err(|error| Error::invalid("export", error.to_string()))?;
            }
            written += events.len();
            if i64::try_from(events.len()).unwrap_or(0) < BATCH {
                break;
            }
        }
        writer
            .into_inner()
            .map_err(|error| Error::invalid("export", error.to_string()))
    }
}

#[cfg(test)]
mod tests {
    use super::safe_cell;

    #[test]
    fn cells_that_a_spreadsheet_would_run_as_a_formula_are_defused() {
        for text in ["=1+1", "+cmd", "-2", "@SUM(A1)", "\tx", "\rx"] {
            assert!(safe_cell(text).starts_with('\''), "{text}");
        }
        assert_eq!(safe_cell("alice"), "alice");
        assert_eq!(safe_cell("a=b"), "a=b");
    }
}
