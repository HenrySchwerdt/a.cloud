use acloud_core::mail::Mailbox;

use super::command::SeqSet;

pub struct Selected {
    pub mailbox: Mailbox,
    pub read_only: bool,
    pub uids: Vec<i64>,
    pub modseq: i64,
}

pub enum ResolveError {
    TooMany,
}

impl Selected {
    pub fn seq_of(&self, uid: i64) -> Option<usize> {
        self.uids.binary_search(&uid).ok().map(|index| index + 1)
    }

    pub fn resolve_seq(&self, set: &SeqSet, cap: usize) -> Result<Vec<(usize, i64)>, ResolveError> {
        let total = self.uids.len();
        let mut out = Vec::new();
        for (low, high) in set.resolve(total as u64) {
            let low = usize::try_from(low).unwrap_or(usize::MAX);
            let high = usize::try_from(high).unwrap_or(usize::MAX).min(total);
            if low == 0 || low > high {
                continue;
            }
            if out.len() + (high - low + 1) > cap {
                return Err(ResolveError::TooMany);
            }
            out.extend((low..=high).map(|seq| (seq, self.uids[seq - 1])));
        }
        Ok(out)
    }

    pub fn resolve_uid(&self, set: &SeqSet, cap: usize) -> Result<Vec<(usize, i64)>, ResolveError> {
        let star = self.uids.last().copied().unwrap_or(0).max(0) as u64;
        let mut out = Vec::new();
        for (low, high) in set.resolve(star) {
            let low = i64::try_from(low).unwrap_or(i64::MAX);
            let high = i64::try_from(high).unwrap_or(i64::MAX);
            let start = self.uids.partition_point(|&uid| uid < low);
            let end = self.uids.partition_point(|&uid| uid <= high);
            if out.len() + end.saturating_sub(start) > cap {
                return Err(ResolveError::TooMany);
            }
            out.extend((start..end).map(|index| (index + 1, self.uids[index])));
        }
        Ok(out)
    }

    pub fn remove(&mut self, expunged: &[i64]) -> Vec<usize> {
        let mut sorted: Vec<i64> = expunged.to_vec();
        sorted.sort_unstable();
        sorted.dedup();
        let mut reports = Vec::with_capacity(sorted.len());
        let mut removed = 0;
        for uid in &sorted {
            if let Ok(index) = self.uids.binary_search(uid) {
                reports.push(index + 1 - removed);
                removed += 1;
            }
        }
        self.uids.retain(|uid| sorted.binary_search(uid).is_err());
        reports
    }
}

pub fn uid_set_text(uids: &[i64]) -> String {
    let mut sorted: Vec<i64> = uids.to_vec();
    sorted.sort_unstable();
    sorted.dedup();
    let mut parts: Vec<String> = Vec::new();
    let mut at = 0;
    while at < sorted.len() {
        let start = sorted[at];
        let mut end = start;
        while at + 1 < sorted.len() && sorted[at + 1] == end + 1 {
            at += 1;
            end = sorted[at];
        }
        parts.push(if start == end {
            start.to_string()
        } else {
            format!("{start}:{end}")
        });
        at += 1;
    }
    parts.join(",")
}
