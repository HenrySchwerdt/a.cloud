use laravel::prelude::*;

use crate::support::ocs::Ocs;

pub async fn index(ocs: Ocs) -> Response {
    ocs.ok(Vec::<String>::new())
}
