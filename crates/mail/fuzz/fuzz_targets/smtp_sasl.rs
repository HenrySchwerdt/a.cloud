#![no_main]

use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    acloud_mail::smtp::fuzz::sasl_plain(data);
    acloud_mail::smtp::fuzz::sasl_login(data);
    acloud_mail::smtp::fuzz::sasl_plain_raw(data);
});
