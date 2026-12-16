#![no_main]

use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    acloud_mail::imap::fuzz::command("UID FETCH 1:* ", data);
});
