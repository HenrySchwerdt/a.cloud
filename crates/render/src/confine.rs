#[derive(Debug, PartialEq, Eq)]
pub enum Confinement {
    Enforced,
    Unavailable(String),
}

#[cfg(target_os = "linux")]
pub fn forbid_file_access() -> Confinement {
    use landlock::{ABI, Access, AccessFs, Ruleset, RulesetAttr, RulesetStatus};

    let restricted = Ruleset::default()
        .handle_access(AccessFs::from_all(ABI::V1))
        .and_then(Ruleset::create)
        .and_then(landlock::RulesetCreated::restrict_self);

    match restricted {
        Ok(status) if status.ruleset == RulesetStatus::FullyEnforced => Confinement::Enforced,
        Ok(status) => Confinement::Unavailable(format!("{:?}", status.landlock)),
        Err(error) => Confinement::Unavailable(error.to_string()),
    }
}

#[cfg(not(target_os = "linux"))]
pub fn forbid_file_access() -> Confinement {
    Confinement::Unavailable("Landlock exists on Linux only".to_owned())
}
