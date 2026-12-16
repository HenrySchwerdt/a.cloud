use super::headers::{TERMINATOR, TERMINATOR_PRIME, find_terminator, unstuff};

pub enum Fed {
    More,
    Done { used: usize, message: Vec<u8> },
    TooBig { used: usize },
}

pub struct DataScanner {
    raw: Vec<u8>,
    limit: usize,
    discarding: bool,
}

impl DataScanner {
    pub fn new(limit: usize) -> Self {
        Self {
            raw: TERMINATOR_PRIME.to_vec(),
            limit,
            discarding: false,
        }
    }

    pub fn feed(&mut self, chunk: &[u8]) -> Fed {
        let before = self.raw.len();
        let start = before.saturating_sub(TERMINATOR.len() - 1);
        self.raw.extend_from_slice(chunk);
        if let Some(at) = find_terminator(&self.raw[start..]) {
            let found = start + at;
            let used = found + TERMINATOR.len() - before;
            if self.discarding {
                return Fed::TooBig { used };
            }
            let message = unstuff(&self.raw[TERMINATOR_PRIME.len()..found + 2]);
            return Fed::Done { used, message };
        }
        if self.discarding || self.raw.len() > self.limit + TERMINATOR.len() {
            self.discarding = true;
            let keep = self.raw.len().saturating_sub(TERMINATOR.len() - 1);
            self.raw.drain(..keep);
        }
        Fed::More
    }
}
