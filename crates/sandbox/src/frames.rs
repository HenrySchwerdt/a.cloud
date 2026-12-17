#[derive(Debug, thiserror::Error)]
#[error("the frames are damaged")]
pub struct Damaged;

pub fn encode(frames: &[(&str, &[u8])]) -> Vec<u8> {
    let mut out = (frames.len() as u32).to_be_bytes().to_vec();
    for (name, body) in frames {
        out.extend_from_slice(&(name.len() as u32).to_be_bytes());
        out.extend_from_slice(name.as_bytes());
        out.extend_from_slice(&(body.len() as u64).to_be_bytes());
        out.extend_from_slice(body);
    }
    out
}

fn take<'a>(bytes: &mut &'a [u8], count: usize) -> Result<&'a [u8], Damaged> {
    let (head, rest) = bytes.split_at_checked(count).ok_or(Damaged)?;
    *bytes = rest;
    Ok(head)
}

fn number<const N: usize>(bytes: &mut &[u8]) -> Result<[u8; N], Damaged> {
    take(bytes, N)?.try_into().map_err(|_| Damaged)
}

pub fn decode(mut bytes: &[u8]) -> Result<Vec<(String, &[u8])>, Damaged> {
    let count = u32::from_be_bytes(number(&mut bytes)?);
    let mut frames = Vec::new();
    for _ in 0..count {
        let length = u32::from_be_bytes(number(&mut bytes)?) as usize;
        let name = String::from_utf8(take(&mut bytes, length)?.to_vec()).map_err(|_| Damaged)?;
        let size = u64::from_be_bytes(number(&mut bytes)?);
        let body = take(&mut bytes, usize::try_from(size).map_err(|_| Damaged)?)?;
        frames.push((name, body));
    }
    Ok(frames)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn frames_round_trip() {
        let bytes = encode(&[("a", b"one"), ("b.pdf", b"")]);
        let frames = decode(&bytes).expect("decode");
        assert_eq!(
            frames,
            vec![
                ("a".to_owned(), &b"one"[..]),
                ("b.pdf".to_owned(), &b""[..])
            ]
        );
    }

    #[test]
    fn truncated_frames_are_refused() {
        let bytes = encode(&[("a", b"one")]);
        assert!(decode(&bytes[..bytes.len() - 1]).is_err());
        assert!(decode(&[0, 0, 0, 9]).is_err());
    }
}
