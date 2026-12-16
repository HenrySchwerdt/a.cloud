use laravel::prelude::*;

use crate::config::CloudConfig;
use crate::support::nextcloud;

pub async fn show(config: laravel::config::Section<CloudConfig>) -> Response {
    (
        [("access-control-allow-origin", "*")],
        Json(nextcloud::status(&config.product_name)),
    )
        .into_response()
}
