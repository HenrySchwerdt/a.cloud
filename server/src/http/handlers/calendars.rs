use acloud_api::{CalendarView, CreateCalendarRequest, UpdateCalendarRequest};
use acloud_core::Cloud;
use axum::body::Bytes;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, calendar_views};

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<CalendarView>>> {
    let calendars = cloud.calendars.calendars(account.user.id).await?;

    Ok(Json(
        calendars.iter().map(calendar_views::calendar).collect(),
    ))
}

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    body: Bytes,
) -> Result<Response> {
    let input: CreateCalendarRequest = calendar_views::parse_body(&body)?;
    let created = cloud
        .calendars
        .create_calendar(
            account.user.id,
            &input.name,
            &input.color,
            input.time_zone.as_deref(),
        )
        .await?;

    Ok((
        StatusCode::CREATED,
        Json(calendar_views::calendar(&created)),
    )
        .into_response())
}

pub async fn update(
    Authenticated(account): Authenticated<Account>,
    Params(calendar): Params<String>,
    cloud: Inject<Cloud>,
    body: Bytes,
) -> Result<Json<CalendarView>> {
    let input: UpdateCalendarRequest = calendar_views::parse_body(&body)?;
    let updated = cloud
        .calendars
        .update_calendar(
            account.user.id,
            &calendar,
            input.name.as_deref(),
            input.color.as_deref(),
            input.time_zone.as_deref(),
        )
        .await?;

    Ok(Json(calendar_views::calendar(&updated)))
}

pub async fn destroy(
    Authenticated(account): Authenticated<Account>,
    Params(calendar): Params<String>,
    cloud: Inject<Cloud>,
) -> Result<StatusCode> {
    cloud
        .calendars
        .delete_calendar(account.user.id, &calendar)
        .await?;

    Ok(StatusCode::NO_CONTENT)
}
