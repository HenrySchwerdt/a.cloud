use crate::error::{Error, Result};
use crate::smoke::http::base64;
use std::io::{Read, Write};
use std::time::Instant;

const MEGABYTE: usize = 1024 * 1024;
const BLOCK: usize = 256 * 1024;
const DEFAULT_MEGABYTES: usize = 512;
const DEFAULT_RUNS: usize = 3;

struct Pattern {
    remaining: usize,
    block: Vec<u8>,
}

impl Read for Pattern {
    fn read(&mut self, buffer: &mut [u8]) -> std::io::Result<usize> {
        let count = buffer.len().min(self.remaining).min(self.block.len());
        buffer[..count].copy_from_slice(&self.block[..count]);
        self.remaining -= count;

        Ok(count)
    }
}

fn rate(bytes: usize, started: Instant) -> f64 {
    bytes as f64 / MEGABYTE as f64 / started.elapsed().as_secs_f64()
}

fn upload(agent: &ureq::Agent, url: &str, auth: &str, bytes: usize) -> Result<f64> {
    let block: Vec<u8> = (0..BLOCK)
        .map(|n| (n.wrapping_mul(2_654_435_761) >> 24) as u8)
        .collect();
    let mut body = Pattern {
        remaining: bytes,
        block,
    };
    let started = Instant::now();
    agent
        .put(url)
        .header("Authorization", auth)
        .header("Content-Length", bytes.to_string())
        .send(ureq::SendBody::from_reader(&mut body))
        .map_err(|error| Error::new(format!("upload failed: {error}")))?;

    Ok(rate(bytes, started))
}

fn download(agent: &ureq::Agent, url: &str, auth: &str) -> Result<f64> {
    let started = Instant::now();
    let response = agent
        .get(url)
        .header("Authorization", auth)
        .call()
        .map_err(|error| Error::new(format!("download failed: {error}")))?;
    let mut reader = response.into_body().into_reader();
    let mut buffer = vec![0_u8; BLOCK];
    let mut total = 0;
    loop {
        let read = reader.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        total += read;
    }

    Ok(rate(total, started))
}

pub fn run(
    base: &str,
    user: Option<&str>,
    password: Option<&str>,
    megabytes: Option<&str>,
    runs: Option<&str>,
    out: &mut impl Write,
) -> Result<bool> {
    let (Some(user), Some(password)) = (user, password) else {
        return Err(Error::new(
            "bench needs --user and --password (an app password)",
        ));
    };
    let megabytes = megabytes
        .and_then(|v| v.parse().ok())
        .unwrap_or(DEFAULT_MEGABYTES);
    let runs = runs.and_then(|v| v.parse().ok()).unwrap_or(DEFAULT_RUNS);
    let auth = format!("Basic {}", base64(&format!("{user}:{password}")));
    let url = format!(
        "{}/remote.php/dav/files/{user}/bench-{megabytes}mb.bin",
        base.trim_end_matches('/')
    );
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .http_status_as_error(true)
        .timeout_global(None)
        .build()
        .into();
    writeln!(out, "{megabytes} MB, {runs} runs, HTTP/1.1, {base}")?;
    for run in 1..=runs {
        let up = upload(&agent, &url, &auth, megabytes * MEGABYTE)?;
        let down = download(&agent, &url, &auth)?;
        writeln!(
            out,
            "run {run}: upload {up:.0} MB/s, download {down:.0} MB/s"
        )?;
    }
    agent
        .delete(&url)
        .header("Authorization", &auth)
        .call()
        .map_err(|error| Error::new(format!("cleanup failed: {error}")))?;

    Ok(true)
}
