use std::path::PathBuf;

use acloud_mail::smtp::fuzz;

fn inputs(target: &str) -> Vec<Vec<u8>> {
    let directory = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("fuzz")
        .join("corpus")
        .join(target);
    let mut found = Vec::new();
    for entry in std::fs::read_dir(directory).unwrap() {
        found.push(std::fs::read(entry.unwrap().path()).unwrap());
    }
    assert!(!found.is_empty());
    found
}

#[test]
fn the_command_corpus_never_panics_and_bare_line_endings_are_never_clean() {
    for line in inputs("smtp_command") {
        fuzz::command(&line);
        let mut ended = line.clone();
        ended.extend_from_slice(b"\r\n");
        fuzz::command(&ended);
    }
    assert!(!fuzz::command(b"MAIL FROM:<a@b.example>\n"));
    assert!(!fuzz::command(b"NOOP\r\r\n"));
}

#[test]
fn the_data_corpus_ends_exactly_at_the_first_crlf_dot_crlf_for_every_chunking() {
    for input in inputs("smtp_data") {
        let Some((first, body)) = input.split_first() else {
            continue;
        };
        let whole = fuzz::data(body, body.len().max(1), 4096);
        for chunk in [1, usize::from(*first) + 1, 7, 64] {
            let split = fuzz::data(body, chunk, 4096);
            assert_eq!(whole.message, split.message);
            assert_eq!(whole.used, split.used);
            assert_eq!(whole.too_big, split.too_big);
        }
        if whole.message.is_some() {
            let mut primed = b"\r\n".to_vec();
            primed.extend_from_slice(body);
            let end = primed.windows(5).position(|w| w == b"\r\n.\r\n").unwrap();
            assert_eq!(end + 3, whole.used);
        }
    }
}

#[test]
fn the_bdat_and_sasl_corpora_never_panic() {
    for input in inputs("smtp_bdat") {
        let mut line = b"BDAT ".to_vec();
        line.extend_from_slice(&input);
        line.extend_from_slice(b"\r\n");
        fuzz::command(&line);
        fuzz::bare_newline(&input);
    }
    for input in inputs("smtp_sasl") {
        fuzz::sasl_plain(&input);
        fuzz::sasl_login(&input);
        fuzz::sasl_plain_raw(&input);
    }
}
