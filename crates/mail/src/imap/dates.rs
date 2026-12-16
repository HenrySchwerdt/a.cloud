use chrono::{DateTime, Datelike, NaiveDate, NaiveDateTime, TimeZone, Utc};

const MONTHS: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

fn month(text: &str) -> Option<u32> {
    MONTHS
        .iter()
        .position(|name| name.eq_ignore_ascii_case(text))
        .and_then(|index| u32::try_from(index + 1).ok())
}

fn day_part(text: &str) -> Option<NaiveDate> {
    let mut parts = text.trim().splitn(3, '-');
    let day: u32 = parts.next()?.trim().parse().ok()?;
    let month = month(parts.next()?)?;
    let year: i32 = parts.next()?.parse().ok()?;
    if !(1000..=9999).contains(&year) {
        return None;
    }
    NaiveDate::from_ymd_opt(year, month, day)
}

pub fn parse_date(text: &str) -> Option<i64> {
    let midnight = day_part(text)?.and_hms_opt(0, 0, 0)?;
    Some(midnight.and_utc().timestamp())
}

pub fn parse_date_time(text: &str) -> Option<i64> {
    let text = text.trim();
    let (clock, zone) = text.rsplit_once(' ')?;
    let (date, time) = clock.trim().split_once(' ')?;
    let naive: NaiveDateTime = day_part(date)?.and_time(parse_time(time.trim())?);
    let sign = match zone.as_bytes().first()? {
        b'+' => 1_i64,
        b'-' => -1_i64,
        _ => return None,
    };
    if zone.len() != 5 || !zone[1..].bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let hours: i64 = zone[1..3].parse().ok()?;
    let minutes: i64 = zone[3..5].parse().ok()?;
    if hours > 23 || minutes > 59 {
        return None;
    }
    Some(naive.and_utc().timestamp() - sign * (hours * 3600 + minutes * 60))
}

fn parse_time(text: &str) -> Option<chrono::NaiveTime> {
    let mut parts = text.split(':');
    let hour: u32 = parts.next()?.parse().ok()?;
    let minute: u32 = parts.next()?.parse().ok()?;
    let second: u32 = parts.next()?.parse().ok()?;
    if parts.next().is_some() {
        return None;
    }
    chrono::NaiveTime::from_hms_opt(hour, minute, second)
}

pub fn format_internal(timestamp: i64) -> String {
    let moment: DateTime<Utc> = Utc
        .timestamp_opt(timestamp, 0)
        .single()
        .unwrap_or_else(|| Utc.timestamp_opt(0, 0).single().unwrap_or_default());
    let name = MONTHS[usize::try_from(moment.month0()).unwrap_or(0)];
    format!(
        "{:02}-{name}-{:04} {} +0000",
        moment.day(),
        moment.year(),
        moment.format("%H:%M:%S")
    )
}
