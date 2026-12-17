pub struct Rule {
    pub method: &'static str,
    pub pattern: &'static str,
    pub action: &'static str,
    pub object: &'static str,
}

const OCS_ROOTS: [&str; 4] = [
    "/index.php/ocs/v1.php",
    "/index.php/ocs/v2.php",
    "/ocs/v1.php",
    "/ocs/v2.php",
];

const fn rule(
    method: &'static str,
    pattern: &'static str,
    action: &'static str,
    object: &'static str,
) -> Rule {
    Rule {
        method,
        pattern,
        action,
        object,
    }
}

pub const RULES: &[Rule] = &[
    rule("POST", "/office", "office.create", "file"),
    rule("POST", "/office/{id}/copy", "office.copy", "file"),
    rule("POST", "/files/{id}/shares", "share.create", "file"),
    rule("PUT", "/shares/{id}", "share.update", "share"),
    rule("DELETE", "/shares/{id}", "share.delete", "share"),
    rule(
        "POST",
        "/contacts/books",
        "address_book.create",
        "address_book",
    ),
    rule(
        "DELETE",
        "/contacts/books/{book}",
        "address_book.delete",
        "address_book",
    ),
    rule(
        "POST",
        "/contacts/books/{book}/import",
        "contacts.import",
        "address_book",
    ),
    rule(
        "POST",
        "/calendar/calendars/{calendar}/shares",
        "calendar.share",
        "calendar",
    ),
    rule(
        "DELETE",
        "/calendar/shares/{id}",
        "calendar.unshare",
        "share",
    ),
    rule(
        "POST",
        "/contacts/books/{book}/shares",
        "address_book.share",
        "address_book",
    ),
    rule(
        "DELETE",
        "/contacts/shares/{id}",
        "address_book.unshare",
        "share",
    ),
    rule("POST", "/calendar/calendars", "calendar.create", "calendar"),
    rule(
        "DELETE",
        "/calendar/calendars/{calendar}",
        "calendar.delete",
        "calendar",
    ),
    rule(
        "POST",
        "/apps/files_sharing/api/v1/shares",
        "share.create",
        "file",
    ),
    rule(
        "PUT",
        "/apps/files_sharing/api/v1/shares/{id}",
        "share.update",
        "share",
    ),
    rule(
        "DELETE",
        "/apps/files_sharing/api/v1/shares/{id}",
        "share.delete",
        "share",
    ),
    rule(
        "POST",
        "/account/apps",
        "app_password.create",
        "app_password",
    ),
    rule(
        "DELETE",
        "/account/apps/{id}",
        "app_password.revoke",
        "app_password",
    ),
    rule(
        "DELETE",
        "/account/apps",
        "app_password.revoke_all",
        "app_password",
    ),
    rule(
        "GET",
        "/core/getapppassword",
        "app_password.create",
        "app_password",
    ),
    rule(
        "DELETE",
        "/core/apppassword",
        "app_password.revoke",
        "app_password",
    ),
    rule(
        "POST",
        "/login/flow/{token}",
        "app_password.grant",
        "client",
    ),
    rule(
        "POST",
        "/index.php/login/v2/poll",
        "app_password.create",
        "client",
    ),
    rule("POST", "/login/v2/poll", "app_password.create", "client"),
    rule(
        "PUT",
        "/account/password",
        "account.password.change",
        "user",
    ),
    rule(
        "PUT",
        "/account/security/totp",
        "two_factor.totp.enable",
        "user",
    ),
    rule(
        "DELETE",
        "/account/security/totp",
        "two_factor.totp.disable",
        "user",
    ),
    rule(
        "POST",
        "/account/security/recovery-codes",
        "two_factor.recovery.regenerate",
        "user",
    ),
    rule(
        "POST",
        "/account/security/passkeys",
        "two_factor.passkey.add",
        "user",
    ),
    rule(
        "DELETE",
        "/account/security/passkeys/{id}",
        "two_factor.passkey.remove",
        "passkey",
    ),
    rule(
        "DELETE",
        "/account/identities/{id}",
        "sso.identity.unlink",
        "identity",
    ),
    rule("POST", "/account/sso/confirm", "sso.identity.link", "user"),
    rule("DELETE", "/account/sessions/{id}", "session.end", "session"),
    rule("DELETE", "/account/sessions", "session.end_others", "user"),
    rule("POST", "/admin/users", "admin.user.create", "user"),
    rule("PUT", "/admin/users/{id}", "admin.user.update", "user"),
    rule(
        "PUT",
        "/admin/users/{id}/groups",
        "admin.user.groups",
        "user",
    ),
    rule(
        "DELETE",
        "/admin/users/{id}/sessions",
        "admin.user.sessions_end",
        "user",
    ),
    rule(
        "DELETE",
        "/admin/users/{id}/sessions/{session}",
        "admin.user.session_end",
        "user",
    ),
    rule("POST", "/admin/users/import", "admin.user.import", "user"),
    rule(
        "POST",
        "/admin/invitations",
        "admin.invitation.create",
        "invitation",
    ),
    rule(
        "DELETE",
        "/admin/invitations/{id}",
        "admin.invitation.revoke",
        "invitation",
    ),
    rule("DELETE", "/admin/users/{id}", "admin.user.delete", "user"),
    rule(
        "POST",
        "/admin/users/{id}/restore",
        "admin.user.restore",
        "user",
    ),
    rule(
        "DELETE",
        "/admin/users/{id}/purge",
        "admin.user.purge",
        "user",
    ),
    rule(
        "PUT",
        "/admin/users/{id}/password",
        "admin.user.password_reset",
        "user",
    ),
    rule(
        "DELETE",
        "/admin/users/{id}/second-factor",
        "admin.user.second_factor_reset",
        "user",
    ),
    rule(
        "PUT",
        "/admin/security/password-policy",
        "admin.password_policy.update",
        "settings",
    ),
    rule(
        "DELETE",
        "/admin/security/sessions",
        "admin.sessions.end_all",
        "settings",
    ),
    rule(
        "DELETE",
        "/admin/security/users/{id}/tokens",
        "admin.tokens.revoke",
        "user",
    ),
    rule("POST", "/admin/groups", "admin.group.create", "group"),
    rule(
        "DELETE",
        "/admin/groups/{id}",
        "admin.group.delete",
        "group",
    ),
    rule(
        "PUT",
        "/admin/groups/{id}/members",
        "admin.group.members",
        "group",
    ),
    rule(
        "POST",
        "/admin/sso/providers",
        "sso.provider.create",
        "provider",
    ),
    rule(
        "PUT",
        "/admin/sso/providers/{id}",
        "sso.provider.update",
        "provider",
    ),
    rule(
        "DELETE",
        "/admin/sso/providers/{id}",
        "sso.provider.delete",
        "provider",
    ),
    rule(
        "PUT",
        "/admin/sso/settings",
        "admin.identity_settings.update",
        "settings",
    ),
    rule(
        "PUT",
        "/admin/audit/settings",
        "admin.audit_settings.update",
        "settings",
    ),
];

pub struct Matched {
    pub action: &'static str,
    pub object: &'static str,
    pub id: String,
    pub stateless: bool,
}

fn is_stateless(path: &str) -> bool {
    OCS_ROOTS.iter().any(|root| path.starts_with(root)) || path.starts_with("/index.php/")
}

pub fn find(method: &str, path: &str) -> Option<Matched> {
    let stateless = is_stateless(path);
    let path = OCS_ROOTS
        .iter()
        .find_map(|root| path.strip_prefix(root))
        .unwrap_or(path);
    RULES
        .iter()
        .filter(|rule| rule.method == method)
        .find_map(|rule| {
            segments_match(rule.pattern, path).map(|id| Matched {
                action: rule.action,
                object: rule.object,
                id,
                stateless,
            })
        })
}

fn segments_match(pattern: &str, path: &str) -> Option<String> {
    let pattern: Vec<&str> = pattern.trim_matches('/').split('/').collect();
    let path: Vec<&str> = path.trim_matches('/').split('/').collect();
    if pattern.len() != path.len() {
        return None;
    }
    let mut id = String::new();
    for (wanted, found) in pattern.iter().zip(&path) {
        if wanted.starts_with('{') {
            if id.is_empty() {
                (*found).clone_into(&mut id);
            }
        } else if wanted != found {
            return None;
        }
    }
    Some(id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_web_and_ocs_paths_and_carries_the_first_parameter() {
        let share = find("POST", "/files/42/shares").expect("share");
        assert_eq!((share.action, share.id.as_str()), ("share.create", "42"));
        let ocs = find("POST", "/ocs/v2.php/apps/files_sharing/api/v1/shares").expect("ocs");
        assert_eq!(ocs.action, "share.create");
        let nested = find(
            "DELETE",
            "/index.php/ocs/v1.php/apps/files_sharing/api/v1/shares/9",
        )
        .expect("nested");
        assert_eq!((nested.action, nested.id.as_str()), ("share.delete", "9"));
        assert!(find("GET", "/files/42/shares").is_none());
        assert!(find("DELETE", "/admin/users/1/other").is_none());
    }
}
