use std::path::Path;

#[derive(Debug, PartialEq, Eq)]
pub enum Confinement {
    Enforced,
    Unavailable(String),
}

#[cfg(target_os = "linux")]
pub fn confine(writable: &[&Path]) -> Confinement {
    use landlock::{
        ABI, Access, AccessFs, AccessNet, PathBeneath, PathFd, Ruleset, RulesetAttr,
        RulesetCreatedAttr, RulesetStatus, Scope,
    };

    let newest = ABI::V10;
    let restricted = (|| -> Result<landlock::RestrictionStatus, String> {
        let mut created = Ruleset::default()
            .handle_access(AccessFs::from_all(newest))
            .and_then(|ruleset| ruleset.handle_access(AccessNet::from_all(newest)))
            .and_then(|ruleset| ruleset.scope(Scope::from_all(newest)))
            .and_then(Ruleset::create)
            .map_err(|error| error.to_string())?;
        for directory in writable {
            let fd = PathFd::new(directory).map_err(|error| error.to_string())?;
            created = created
                .add_rule(PathBeneath::new(fd, AccessFs::from_all(newest)))
                .map_err(|error| error.to_string())?;
        }
        created.restrict_self().map_err(|error| error.to_string())
    })();

    match restricted {
        Ok(status) if status.ruleset == RulesetStatus::NotEnforced => {
            Confinement::Unavailable(format!("{:?}", status.landlock))
        }
        Ok(_) => Confinement::Enforced,
        Err(error) => Confinement::Unavailable(error),
    }
}

#[cfg(not(target_os = "linux"))]
pub fn confine(_writable: &[&Path]) -> Confinement {
    Confinement::Unavailable("Landlock exists on Linux only".to_owned())
}
