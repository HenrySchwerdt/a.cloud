use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::mail_discovery;

const LOOKUPS_PER_MINUTE: u32 = 60;

pub fn routes(route: &mut Router) {
    route
        .middleware(Throttle::per_minute(LOOKUPS_PER_MINUTE).bucket("mail-discovery"))
        .group(|route| {
            route.get("/mail/config-v1.1.xml", mail_discovery::thunderbird);
            route.get(
                "/.well-known/autoconfig/mail/config-v1.1.xml",
                mail_discovery::thunderbird,
            );
            route.post("/autodiscover/autodiscover.xml", mail_discovery::outlook);
            route.post("/Autodiscover/Autodiscover.xml", mail_discovery::outlook);
        });
}
