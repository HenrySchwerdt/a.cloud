#![no_main]

use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    acloud_mail::smtp::fuzz::command(data);
    let mut line = data.to_vec();
    line.extend_from_slice(b"\r\n");
    acloud_mail::smtp::fuzz::command(&line);
});
