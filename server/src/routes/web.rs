use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::http::middleware::{LimitBody, Timeout};
use laravel::prelude::*;

use crate::http::handlers::{
    account_passwords, address_books, admin, admin_audit, admin_mail, admin_mail_addresses,
    admin_search, admin_second_factors, admin_sso, agent_tokens, app_tokens, calendar_events,
    calendar_feeds, calendar_freebusy, calendar_page, calendar_search, calendar_settings,
    calendar_shares, calendars, contact_birthdays, contact_shares, contact_transfers, contacts,
    contacts_page, file_archive, file_comments, file_content, file_copies, file_relocations,
    file_restores, file_selections, file_shares, file_stars, file_suggestions, file_thumbnails,
    file_trash, file_versions, files, files_home, folder_children, folders, global_search,
    group_members, groups, home, iam, login_flows, notifications, office_bytes, office_copies,
    office_creations, office_editors, office_media, office_models, office_patches, office_saves,
    profile, project_dashboard, project_issues, project_pages, project_rules, project_transfer,
    project_work, projects_pages, projects_write, public_files, public_shares, recent_files,
    search_full, search_results, security, sessions, setup, share_targets, shared_files, shares,
    starred_files, team_folder_groups, team_folders, trashed_files, user_deletions, user_passwords,
    users, version_content, version_restores,
};
use crate::http::middleware::ensure_admin;
use crate::identity::guard::bound_session;
use crate::routes::{chat, editing, identity, mail, meet, wiki};

pub fn routes(route: &mut Router) {
    guests(route);
    identity::guests(route);
    identity::open(route);
    public(route);
    meet::routes(route);
    chat::routes(route);
    editing::routes(route);
    route
        .middleware((Authenticate, bound_session))
        .group(|route| {
            identity::authenticated(route);
            route.post("/logout", sessions::destroy);
            login_flow(route);
            browsing(route);
            streams(route);
            file_actions(route);
            office(route);
            sharing(route);
            account(route);
            calendar(route);
            contacts(route);
            wiki::routes(route);
            mail::routes(route);
            projects(route);
            project_extras(route);
        });
    route
        .prefix("/admin")
        .middleware((Authenticate, bound_session, ensure_admin))
        .group(administration);
    route.fallback(async || laravel::abort(404));
}

fn guests(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/setup", setup::create);
        route.post("/setup", setup::store);
        route.get("/login", sessions::create);
        route.post("/login", sessions::store);
    });
}

fn public(route: &mut Router) {
    route.get("/s/{token}", public_shares::show);
    route.get("/s/{token}/folders/{id}", public_shares::folder);
    route.post("/s/{token}/unlock", public_shares::unlock);
    route
        .get("/s/{token}/files/{id}/content", public_files::content)
        .middleware(Timeout::none());
    route.get("/s/{token}/files/{id}/thumbnail", public_files::thumbnail);
}

fn login_flow(route: &mut Router) {
    route.get("/login/flow/{token}", login_flows::show);
    route.post("/login/flow/{token}", login_flows::store);
}

fn browsing(route: &mut Router) {
    route.get("/", home::landing);
    route.get("/home", home::show);
    route.get("/search", global_search::index);
    route.get("/search/full", search_full::index);
    route.get("/search/instant", search_full::instant);
    route.get("/search/results", search_full::results);
    route.get("/files", folders::index);
    route.get("/files/home", files_home::show);
    route.get("/files/folders/{id}", folders::show);
    route.get("/files/folders/{id}/children", folder_children::show);
    route.get("/files/recent", recent_files::index);
    route.get("/files/starred", starred_files::index);
    route.get("/files/shared", shared_files::index);
    route.get("/files/trash", trashed_files::index);
    route.get("/files/search", search_results::index);
    route.get("/files/suggest", file_suggestions::index);
    route.get("/files/{id}", files::show);
    route.get("/files/{id}/versions", file_versions::index);
    route.get("/files/{id}/comments", file_comments::index);
    route.post("/files/{id}/comments", file_comments::store);
    route.delete("/files/{id}/comments/{comment}", file_comments::destroy);
}

fn streams(route: &mut Router) {
    route
        .put("/files", files::store)
        .middleware((LimitBody::none(), Timeout::none()));
    route
        .get("/files/archive", file_archive::show)
        .middleware(Timeout::none());
    route
        .get("/files/{id}/content", file_content::show)
        .middleware(Timeout::none());
    route
        .get("/versions/{id}/content", version_content::show)
        .middleware(Timeout::none());
    route.get("/files/{id}/thumbnail", file_thumbnails::show);
}

fn file_actions(route: &mut Router) {
    route.post("/files/folders", folders::store);
    route.post("/files/select", file_selections::store);
    route.delete("/files/trash", trashed_files::destroy);
    route.post("/files/{id}/relocate", file_relocations::store);
    route.post("/files/{id}/copy", file_copies::store);
    route.put("/files/{id}/star", file_stars::update);
    route.post("/files/{id}/trash", file_trash::store);
    route.post("/files/{id}/restore", file_restores::store);
    route.delete("/files/{id}", files::destroy);
    route.post("/versions/{id}/restore", version_restores::store);
}

fn office(route: &mut Router) {
    route.get("/office/{id}", office_editors::show);
    route.post("/office", office_creations::store);
    route
        .post("/office/{id}/copy", office_copies::store)
        .middleware(LimitBody::megabytes(96));
    route
        .put("/office/{id}", office_saves::update)
        .middleware(LimitBody::megabytes(96));
    route
        .patch("/office/{id}", office_patches::update)
        .middleware(LimitBody::megabytes(96));
    route
        .put("/office/{id}/bytes", office_bytes::update)
        .middleware(LimitBody::megabytes(96));
    route.get("/office/{id}/model", office_models::show);
    route.get("/office/{id}/media", office_media::show);
}

fn sharing(route: &mut Router) {
    route.get("/files/{id}/shares", file_shares::index);
    route.post("/files/{id}/shares", file_shares::store);
    route.put("/shares/{id}", shares::update);
    route.delete("/shares/{id}", shares::destroy);
    route.get("/share-targets", share_targets::index);
}

fn account(route: &mut Router) {
    route.get("/account", profile::show);
    route.put("/account/start-page", home::choose);
    route.put("/account/theme", home::choose_theme);
    route.post("/notifications/read", notifications::read);
    route.get("/account/notifications", notifications::show);
    route.put("/account/notifications", notifications::update);
    route.get("/account/security", security::show);
    route.get("/account/agents", agent_tokens::index);
    route.post("/account/agents", agent_tokens::store);
    route.delete("/account/agents/{id}", agent_tokens::destroy);
    route.get("/account/apps", app_tokens::index);
    route.post("/account/apps", app_tokens::store);
    route.delete("/account/apps/{id}", app_tokens::destroy);
    route.put("/account/password", account_passwords::update);
}

fn calendar(route: &mut Router) {
    route.get("/calendar", calendar_page::index);
    route.get("/calendar/calendars", calendars::index);
    route.post("/calendar/calendars", calendars::store);
    route.put("/calendar/calendars/{calendar}", calendars::update);
    route.delete("/calendar/calendars/{calendar}", calendars::destroy);
    route.post("/calendar/subscriptions", calendar_feeds::subscribe);
    route.post(
        "/calendar/calendars/{calendar}/refresh",
        calendar_feeds::refresh,
    );
    route.post(
        "/calendar/calendars/{calendar}/import",
        calendar_feeds::import,
    );
    route.get(
        "/calendar/calendars/{calendar}/export",
        calendar_feeds::export,
    );
    route.get("/calendar/settings", calendar_settings::show);
    route.put("/calendar/settings", calendar_settings::update);
    route.get("/calendar/events", calendar_events::index);
    route.post("/calendar/events", calendar_events::store);
    route.post("/calendar/changes/{id}/undo", calendar_events::undo);
    route.post(
        "/calendar/calendars/{calendar}/events/{uid}/rsvp",
        calendar_events::rsvp,
    );
    route.get("/calendar/freebusy", calendar_freebusy::index);
    route.get("/calendar/search", calendar_search::index);
    route.get(
        "/calendar/calendars/{calendar}/shares",
        calendar_shares::index,
    );
    route.post(
        "/calendar/calendars/{calendar}/shares",
        calendar_shares::store,
    );
    route.put("/calendar/shares/{id}", calendar_shares::update);
    route.delete("/calendar/shares/{id}", calendar_shares::destroy);
    route.put(
        "/calendar/calendars/{calendar}/events/{uid}",
        calendar_events::update,
    );
    route.delete(
        "/calendar/calendars/{calendar}/events/{uid}",
        calendar_events::destroy,
    );
}

fn contacts(route: &mut Router) {
    route.get("/contacts", contacts_page::index);
    route.get("/contacts/books", address_books::index);
    route.post("/contacts/books", address_books::store);
    route.put("/contacts/books/{book}", address_books::update);
    route.delete("/contacts/books/{book}", address_books::destroy);
    route.get("/contacts/cards", contacts::index);
    route.get("/contacts/birthdays", contact_birthdays::index);
    route.post("/contacts/books/{book}/cards", contacts::store);
    route.get("/contacts/books/{book}/cards/{uid}", contacts::show);
    route.put("/contacts/books/{book}/cards/{uid}", contacts::update);
    route.delete("/contacts/books/{book}/cards/{uid}", contacts::destroy);
    route.get("/contacts/books/{book}/cards/{uid}/photo", contacts::photo);
    route.post("/contacts/books/{book}/labels", contacts::relabel);
    route.post("/contacts/books/{book}/merge", contacts::merge);
    route.post("/contacts/changes/{id}/undo", contacts::undo);
    route.get("/contacts/books/{book}/shares", contact_shares::index);
    route.post("/contacts/books/{book}/shares", contact_shares::store);
    route.put("/contacts/shares/{id}", contact_shares::update);
    route.delete("/contacts/shares/{id}", contact_shares::destroy);
    route
        .post("/contacts/books/{book}/import", contact_transfers::import)
        .middleware((
            LimitBody::bytes(contact_transfers::MAX_IMPORT_BYTES),
            Timeout::none(),
        ));
    route.get("/contacts/books/{book}/export", contact_transfers::export);
}

fn project_extras(route: &mut Router) {
    route.get("/projects/export", project_transfer::export);
    route.get("/projects/dashboard", project_dashboard::show);
    route.post("/projects/dashboard/gadgets", project_dashboard::store);
    route.delete(
        "/projects/dashboard/gadgets/{id}",
        project_dashboard::destroy,
    );
    route.post("/projects/{project}/import", project_transfer::import);
    route.get("/projects/{project}/rules", project_rules::index);
    route.post("/projects/{project}/rules", project_rules::store);
    route.delete("/projects/rule/{id}", project_rules::destroy);
    route.get("/projects/{project}/candidates", projects_write::candidates);
}

fn projects(route: &mut Router) {
    route.get("/projects", projects_pages::work);
    route.post("/projects", projects_write::store);
    route.get("/projects/directory", projects_pages::directory);
    route.get("/projects/search", projects_pages::search);
    route.get("/projects/notifications", projects_pages::notifications);
    route.get("/projects/quick", project_work::quick);
    route.post("/projects/notices/read", project_work::read_notices);
    route.post("/projects/issue/bulk", project_issues::bulk);
    route.patch("/projects/issue/{id}", project_issues::update);
    route.delete("/projects/issue/{id}", project_issues::destroy);
    route.post("/projects/issue/{id}/move", project_issues::move_issue);
    route.post("/projects/issue/{id}/comments", project_issues::comment);
    route.post("/projects/issue/{id}/links", project_issues::link);
    route.put("/projects/issue/{id}/watch", project_issues::watch);
    route.post("/projects/issue/{id}/attachments", project_issues::attach);
    route.put("/projects/comment/{id}", project_issues::edit_comment);
    route.delete("/projects/comment/{id}", project_issues::delete_comment);
    route.delete("/projects/link/{id}", project_issues::unlink);
    route.delete("/projects/attachment/{id}", project_issues::detach);
    route.put("/projects/sprint/{id}", project_work::rename_sprint);
    route.post("/projects/sprint/{id}/start", project_work::start_sprint);
    route.post(
        "/projects/sprint/{id}/complete",
        project_work::complete_sprint,
    );
    route.delete("/projects/sprint/{id}", project_work::delete_sprint);
    route.post("/projects/filter", project_work::create_filter);
    route.put("/projects/filter/{id}", project_work::update_filter);
    route.delete("/projects/filter/{id}", project_work::delete_filter);
    route.get("/projects/filter/{id}/shares", project_work::filter_shares);
    route.post("/projects/filter/{id}/shares", project_work::share_filter);
    route.delete(
        "/projects/filter/{id}/shares/{share}",
        project_work::unshare_filter,
    );
    route.put("/projects/{project}", projects_write::update);
    route.put("/projects/{project}/star", projects_write::star);
    route.put("/projects/{project}/members", projects_write::set_member);
    route.delete(
        "/projects/{project}/members/{member}",
        projects_write::remove_member,
    );
    route.post("/projects/{project}/config", projects_write::configure);
    route.get("/projects/{project}/config", projects_write::config);
    route.get("/projects/{project}/people", projects_write::people);
    route.post("/projects/{project}/issues", project_issues::store);
    route.post("/projects/{project}/sprints", projects_write::create_sprint);
    route.get("/projects/{project}/board", project_pages::board);
    route.get("/projects/{project}/backlog", project_pages::backlog);
    route.get("/projects/{project}/issues", project_pages::list);
    route.get("/projects/{project}/issues/{key}", project_pages::issue);
    route.get("/projects/{project}/roadmap", project_pages::roadmap);
    route.get("/projects/{project}/reports", project_pages::reports);
    route.get("/projects/{project}/releases", project_pages::releases);
    route.get("/projects/{project}/settings", project_pages::settings);
}

fn administration(route: &mut Router) {
    route.get("/", admin::home);
    route.get("/users", users::index);
    route.get("/permissions", iam::page);
    route.post("/users", users::store);
    route.put("/users/{id}", users::update);
    route.delete("/users/{id}", users::destroy);
    route.get("/users/{id}/deletion", user_deletions::plan);
    route.post("/users/{id}/restore", user_deletions::restore);
    route.delete("/users/{id}/purge", user_deletions::purge);
    route.put("/users/{id}/password", user_passwords::update);
    route.get("/mail", admin_mail::index);
    route.post("/iam/rules", iam::store);
    route.put("/iam/rules/{id}", iam::update);
    route.delete("/iam/rules/{id}", iam::destroy);
    route.post("/iam/check", iam::check);
    route.post("/iam/who-can", iam::who_can);
    route.get("/iam/users/{id}/access", iam::what_can);
    route.get("/mail/addresses", admin_mail_addresses::index);
    route.post("/mail/addresses", admin_mail_addresses::store);
    route.delete("/mail/addresses/{id}", admin_mail_addresses::destroy);
    route.post("/mail/domains", admin_mail::store);
    route.put("/mail/domains/{id}", admin_mail::update);
    route.delete("/mail/domains/{id}", admin_mail::destroy);
    route.post("/mail/domains/{id}/dkim", admin_mail::generate_key);
    route.delete("/mail/domains/{id}/dkim", admin_mail::remove_key);
    route.get("/mail/domains/{id}/records", admin_mail::records);
    route.get("/mail/domains/{id}/check", admin_mail::check);
    route.get("/groups", groups::index);
    route.post("/groups", groups::store);
    route.get("/groups/{id}", groups::show);
    route.delete("/groups/{id}", groups::destroy);
    route.put("/groups/{id}/members", group_members::update);
    route.get("/team-folders", team_folders::index);
    route.post("/team-folders", team_folders::store);
    route.put("/team-folders/{id}", team_folders::update);
    route.delete("/team-folders/{id}", team_folders::destroy);
    route.post("/team-folders/{id}/restore", team_folders::restore);
    route.delete("/team-folders/{id}/purge", team_folders::purge);
    route.put("/team-folders/{id}/groups", team_folder_groups::update);
    route.delete(
        "/team-folders/{id}/groups/{group}",
        team_folder_groups::destroy,
    );
    route.get("/sso", admin_sso::index);
    route.post("/sso/providers", admin_sso::store);
    route.put("/sso/providers/{id}", admin_sso::update);
    route.delete("/sso/providers/{id}", admin_sso::destroy);
    route.put("/sso/settings", admin_sso::update_settings);
    route.delete("/users/{id}/second-factor", admin_second_factors::destroy);
    route.get("/audit", admin_audit::index);
    route.put("/audit/settings", admin_audit::update_settings);
    route.get("/search", admin_search::show);
    route.put("/search/settings", admin_search::update);
    route.post("/search/backfill", admin_search::backfill);
}
