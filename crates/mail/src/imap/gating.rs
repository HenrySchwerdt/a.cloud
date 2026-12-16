use super::command::Command;

pub(super) enum Need {
    Any,
    Unauthenticated,
    Authenticated,
    Selected,
}

pub(super) struct SyncPlan {
    pub(super) before: bool,
    pub(super) after: Option<bool>,
}

pub(super) fn sync_plan(command: &Command) -> SyncPlan {
    match command {
        Command::Fetch { uid, .. }
        | Command::Store { uid, .. }
        | Command::Search { uid, .. }
        | Command::Copy { uid, .. }
        | Command::Move { uid, .. } => SyncPlan {
            before: *uid,
            after: Some(*uid),
        },
        Command::Create(_)
        | Command::Delete(_)
        | Command::Rename(..)
        | Command::Subscribe(_)
        | Command::Unsubscribe(_)
        | Command::List(_)
        | Command::Lsub { .. }
        | Command::Status { .. }
        | Command::Append { .. }
        | Command::Namespace => SyncPlan {
            before: false,
            after: Some(true),
        },
        _ => SyncPlan {
            before: false,
            after: None,
        },
    }
}

pub(super) fn need(command: &Command) -> Need {
    match command {
        Command::Capability | Command::Noop | Command::Logout | Command::Id(_) => Need::Any,
        Command::StartTls | Command::Login { .. } | Command::Authenticate { .. } => {
            Need::Unauthenticated
        }
        Command::Check
        | Command::Close
        | Command::Unselect
        | Command::Expunge { .. }
        | Command::Search { .. }
        | Command::Fetch { .. }
        | Command::Store { .. }
        | Command::Copy { .. }
        | Command::Move { .. } => Need::Selected,
        _ => Need::Authenticated,
    }
}
