#[derive(Debug, PartialEq, Eq)]
pub enum Confinement {
    Enforced,
    Unavailable(String),
}

#[cfg(target_os = "linux")]
pub fn confine() -> Confinement {
    use landlock::{ABI, Access, AccessFs, AccessNet, Ruleset, RulesetAttr, RulesetStatus, Scope};

    let newest = ABI::V10;
    let restricted = Ruleset::default()
        .handle_access(AccessFs::from_all(newest))
        .and_then(|ruleset| ruleset.handle_access(AccessNet::from_all(newest)))
        .and_then(|ruleset| ruleset.scope(Scope::from_all(newest)))
        .and_then(Ruleset::create)
        .and_then(landlock::RulesetCreated::restrict_self);

    match restricted {
        Ok(status) if status.ruleset == RulesetStatus::NotEnforced => {
            Confinement::Unavailable(format!("{:?}", status.landlock))
        }
        Ok(_) => Confinement::Enforced,
        Err(error) => Confinement::Unavailable(error.to_string()),
    }
}

#[cfg(not(target_os = "linux"))]
pub fn confine() -> Confinement {
    Confinement::Unavailable("Landlock exists on Linux only".to_owned())
}
