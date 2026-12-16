#![no_main]

use libfuzzer_sys::fuzz_target;

const LIMIT: usize = 4096;

fuzz_target!(|data: &[u8]| {
    let Some((first, input)) = data.split_first() else {
        return;
    };
    let chunk = usize::from(*first) + 1;
    let whole = acloud_mail::smtp::fuzz::data(input, input.len().max(1), LIMIT);
    let split = acloud_mail::smtp::fuzz::data(input, chunk, LIMIT);
    assert_eq!(whole.message, split.message);
    assert_eq!(whole.used, split.used);
    assert_eq!(whole.too_big, split.too_big);
    assert!(whole.used <= input.len());
    if whole.message.is_some() || whole.too_big {
        let mut primed = b"\r\n".to_vec();
        primed.extend_from_slice(input);
        let first_end = primed
            .windows(5)
            .position(|window| window == b"\r\n.\r\n")
            .map(|at| at + 5 - 2);
        assert_eq!(first_end, Some(whole.used));
    }
    if let Some(message) = &whole.message {
        assert!(message.len() <= whole.used);
    }
});
