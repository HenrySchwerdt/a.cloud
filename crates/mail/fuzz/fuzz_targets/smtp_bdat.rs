#![no_main]

use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    let Some((first, rest)) = data.split_first() else {
        return;
    };
    let mut line = b"BDAT ".to_vec();
    line.extend_from_slice(rest);
    line.extend_from_slice(b"\r\n");
    acloud_mail::smtp::fuzz::command(&line);
    let at = (usize::from(*first) % (rest.len() + 1)).min(rest.len());
    let (head, tail) = rest.split_at(at);
    let joined: Vec<u8> = head.iter().chain(tail).copied().collect();
    assert_eq!(
        acloud_mail::smtp::fuzz::bare_newline(&joined),
        acloud_mail::smtp::fuzz::bare_newline(rest)
    );
    if !rest.iter().any(|byte| *byte == b'\r' || *byte == b'\n') {
        assert!(!acloud_mail::smtp::fuzz::bare_newline(rest));
    }
    if rest.windows(2).all(|pair| pair != b"\r\n") && rest.contains(&b'\n') {
        assert!(acloud_mail::smtp::fuzz::bare_newline(rest));
    }
});
