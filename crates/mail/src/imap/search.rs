use super::command::{SearchKey, SearchReturn};
use super::connection::{Connection, Handled};
use super::response::Reply;
use super::view::uid_set_text;

fn mentions_modseq(key: &SearchKey) -> bool {
    match key {
        SearchKey::ModSeq(_) => true,
        SearchKey::Not(inner) => mentions_modseq(inner),
        SearchKey::Or(a, b) => mentions_modseq(a) || mentions_modseq(b),
        SearchKey::And(keys) => keys.iter().any(mentions_modseq),
        _ => false,
    }
}

impl Connection {
    pub async fn cmd_search(
        &mut self,
        uid: bool,
        returns: Option<Vec<SearchReturn>>,
        key: &SearchKey,
        tag: &str,
    ) -> Handled {
        if mentions_modseq(key) {
            self.enabled.condstore = true;
        }
        let Some(selected) = self.selected.as_ref() else {
            return Ok(Reply::bad("no mailbox selected"));
        };
        let found = match self.eval(key, selected).await {
            Ok(found) => found,
            Err(reply) => return Ok(reply),
        };
        let numbers: Vec<i64> = if uid {
            found
        } else {
            found
                .iter()
                .filter_map(|&u| selected.seq_of(u).and_then(|seq| i64::try_from(seq).ok()))
                .collect()
        };
        let options = returns.or_else(|| self.enabled.rev2.then(|| vec![SearchReturn::All]));
        let line = match options {
            None => classic_line(&numbers),
            Some(options) => esearch_line(&options, &numbers, uid, tag),
        };
        self.out.extend_from_slice(&line);
        Ok(Reply::ok("SEARCH completed"))
    }
}

fn classic_line(numbers: &[i64]) -> Vec<u8> {
    let mut line = b"* SEARCH".to_vec();
    for number in numbers {
        line.push(b' ');
        line.extend_from_slice(number.to_string().as_bytes());
    }
    line.extend_from_slice(b"\r\n");
    line
}

fn esearch_line(options: &[SearchReturn], numbers: &[i64], uid: bool, tag: &str) -> Vec<u8> {
    let mut line = format!("* ESEARCH (TAG \"{tag}\")").into_bytes();
    if uid {
        line.extend_from_slice(b" UID");
    }
    for option in options {
        let part = match option {
            SearchReturn::Min => numbers.iter().min().map(|first| format!(" MIN {first}")),
            SearchReturn::Max => numbers.iter().max().map(|last| format!(" MAX {last}")),
            SearchReturn::Count => Some(format!(" COUNT {}", numbers.len())),
            SearchReturn::All => {
                (!numbers.is_empty()).then(|| format!(" ALL {}", uid_set_text(numbers)))
            }
        };
        if let Some(part) = part {
            line.extend_from_slice(part.as_bytes());
        }
    }
    line.extend_from_slice(b"\r\n");
    line
}
