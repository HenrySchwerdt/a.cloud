use std::collections::VecDeque;
use std::io::Write;
use std::os::unix::fs::FileExt;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, LazyLock, Mutex, PoisonError};
use std::time::{Duration, Instant};

use bytes::{Bytes, BytesMut};
use futures_util::{Stream, StreamExt};
use tokio::sync::{Notify, OwnedSemaphorePermit, Semaphore};
use tokio::task::JoinHandle;

use crate::transfers::TransferGuard;
use crate::{Error, Result};

pub const CHUNK_BYTES: usize = 512 * 1024;
const CHUNKS_AHEAD: usize = 2;
const BUDGET_CHUNKS: usize = 512;
const STALL_RELEASE: Duration = Duration::from_secs(3);

static BUDGET: LazyLock<Arc<Semaphore>> = LazyLock::new(|| Arc::new(Semaphore::new(BUDGET_CHUNKS)));

pub type BlobStream = Pin<Box<dyn Stream<Item = std::io::Result<Bytes>> + Send>>;

pub(crate) struct Written {
    pub size: i64,
    pub hash: Option<String>,
}

struct Sink {
    file: std::fs::File,
    hasher: Option<blake3::Hasher>,
}

impl Sink {
    fn write(&mut self, chunk: &[u8]) -> std::io::Result<()> {
        if let Some(hasher) = self.hasher.as_mut() {
            hasher.update(chunk);
        }
        self.file.write_all(chunk)
    }
}

type Pending = JoinHandle<std::io::Result<()>>;

async fn reserve() -> Result<OwnedSemaphorePermit> {
    Arc::clone(&BUDGET)
        .acquire_owned()
        .await
        .map_err(|_| Error::WorkerStopped)
}

pub(crate) async fn write_file<S, E>(
    path: PathBuf,
    chunks: S,
    limit: Option<i64>,
    is_hashed: bool,
) -> Result<Written>
where
    S: Stream<Item = std::result::Result<Bytes, E>>,
    E: Into<Box<dyn std::error::Error + Send + Sync>>,
{
    let sink = tokio::task::spawn_blocking(move || {
        std::fs::File::create(path).map(|file| Sink {
            file,
            hasher: is_hashed.then(blake3::Hasher::new),
        })
    })
    .await
    .map_err(|_| Error::WorkerStopped)??;
    let sink = Arc::new(Mutex::new(sink));
    let mut inflight: Option<Pending> = None;
    let fed = feed(chunks, &sink, &mut inflight, limit).await;
    let finished = settle(inflight).await;
    let size = fed?;
    finished?;
    let sink = Arc::clone(&sink);
    let hash = tokio::task::spawn_blocking(move || {
        let sink = sink.lock().unwrap_or_else(PoisonError::into_inner);
        sink.file.sync_data()?;

        Ok::<_, std::io::Error>(
            sink.hasher
                .as_ref()
                .map(|hasher| hasher.finalize().to_hex().to_string()),
        )
    })
    .await
    .map_err(|_| Error::WorkerStopped)??;

    Ok(Written { size, hash })
}

async fn settle(inflight: Option<Pending>) -> std::io::Result<()> {
    match inflight {
        Some(handle) => handle.await.map_err(std::io::Error::other)?,
        None => Ok(()),
    }
}

async fn dispatch(
    sink: &Arc<Mutex<Sink>>,
    inflight: &mut Option<Pending>,
    chunk: Bytes,
) -> Result<()> {
    let permit = reserve().await?;
    settle(inflight.take()).await?;
    let sink = Arc::clone(sink);
    *inflight = Some(tokio::task::spawn_blocking(move || {
        let _permit = permit;
        sink.lock()
            .unwrap_or_else(PoisonError::into_inner)
            .write(&chunk)
    }));

    Ok(())
}

async fn feed<S, E>(
    chunks: S,
    sink: &Arc<Mutex<Sink>>,
    inflight: &mut Option<Pending>,
    limit: Option<i64>,
) -> Result<i64>
where
    S: Stream<Item = std::result::Result<Bytes, E>>,
    E: Into<Box<dyn std::error::Error + Send + Sync>>,
{
    let mut chunks = std::pin::pin!(chunks);
    let mut pending = BytesMut::new();
    let mut size = 0_i64;
    while let Some(chunk) = chunks.next().await {
        let chunk = chunk.map_err(std::io::Error::other)?;
        size = size.saturating_add(i64::try_from(chunk.len()).unwrap_or(i64::MAX));
        if limit.is_some_and(|limit| size > limit) {
            return Err(Error::QuotaExceeded);
        }
        if pending.is_empty() && chunk.len() >= CHUNK_BYTES {
            dispatch(sink, inflight, chunk).await?;
            continue;
        }
        pending.extend_from_slice(&chunk);
        if pending.len() >= CHUNK_BYTES {
            dispatch(sink, inflight, pending.split().freeze()).await?;
        }
    }
    if !pending.is_empty() {
        dispatch(sink, inflight, pending.freeze()).await?;
    }

    Ok(size)
}

struct Chunk {
    bytes: Bytes,
    offset: u64,
    _permit: OwnedSemaphorePermit,
}

#[derive(Default)]
struct Queue {
    chunks: VecDeque<Chunk>,
    last_taken: Option<Instant>,
    is_finished: bool,
    failure: Option<std::io::Error>,
}

struct Link {
    queue: Mutex<Queue>,
    producer: Notify,
    consumer: Notify,
    is_closed: AtomicBool,
}

impl Link {
    fn queue(&self) -> std::sync::MutexGuard<'_, Queue> {
        self.queue.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

struct Reader {
    link: Arc<Link>,
    _transfer: Option<TransferGuard>,
}

impl Drop for Reader {
    fn drop(&mut self) {
        self.link.is_closed.store(true, Ordering::Release);
        self.link.producer.notify_one();
    }
}

pub(crate) fn read_range(
    file: std::fs::File,
    start: u64,
    length: u64,
    transfer: Option<TransferGuard>,
) -> BlobStream {
    let link = Arc::new(Link {
        queue: Mutex::new(Queue::default()),
        producer: Notify::new(),
        consumer: Notify::new(),
        is_closed: AtomicBool::new(false),
    });
    tokio::spawn(produce(
        Arc::new(file),
        Arc::clone(&link),
        start,
        start.saturating_add(length),
    ));
    let reader = Reader {
        link,
        _transfer: transfer,
    };

    Box::pin(futures_util::stream::unfold(reader, |reader| async move {
        next_chunk(&reader.link).await.map(|item| (item, reader))
    }))
}

async fn next_chunk(link: &Link) -> Option<std::io::Result<Bytes>> {
    loop {
        let notified = link.consumer.notified();
        tokio::pin!(notified);
        notified.as_mut().enable();
        {
            let mut queue = link.queue();
            if let Some(chunk) = queue.chunks.pop_front() {
                queue.last_taken = Some(Instant::now());
                link.producer.notify_one();
                return Some(Ok(chunk.bytes));
            }
            if let Some(error) = queue.failure.take() {
                return Some(Err(error));
            }
            if queue.is_finished {
                return None;
            }
        }
        link.producer.notify_one();
        notified.await;
    }
}

enum Turn {
    Read(OwnedSemaphorePermit),
    Stop,
}

async fn produce(file: Arc<std::fs::File>, link: Arc<Link>, start: u64, end: u64) {
    let mut offset = start;
    while offset < end {
        let permit = match await_turn(&link, &mut offset).await {
            Turn::Read(permit) => permit,
            Turn::Stop => return,
        };
        let wanted =
            usize::try_from(end - offset).map_or(CHUNK_BYTES, |left| left.min(CHUNK_BYTES));
        let source = Arc::clone(&file);
        let at = offset;
        let read = tokio::task::spawn_blocking(move || read_at(&source, at, wanted)).await;
        let mut queue = link.queue();
        match read {
            Ok(Ok(bytes)) if !bytes.is_empty() => {
                offset += bytes.len() as u64;
                queue.chunks.push_back(Chunk {
                    bytes: Bytes::from(bytes),
                    offset: at,
                    _permit: permit,
                });
            }
            Ok(Err(error)) => {
                queue.failure = Some(error);
                break;
            }
            _ => break,
        }
        drop(queue);
        link.consumer.notify_one();
    }
    link.queue().is_finished = true;
    link.consumer.notify_one();
}

async fn await_turn(link: &Link, offset: &mut u64) -> Turn {
    loop {
        if link.is_closed.load(Ordering::Acquire) {
            return Turn::Stop;
        }
        let is_full = link.queue().chunks.len() >= CHUNKS_AHEAD;
        if is_full {
            if tokio::time::timeout(STALL_RELEASE, link.producer.notified())
                .await
                .is_err()
            {
                release_if_stalled(link, offset);
            }
            continue;
        }
        match tokio::time::timeout(STALL_RELEASE, Arc::clone(&BUDGET).acquire_owned()).await {
            Ok(Ok(permit)) => return Turn::Read(permit),
            Ok(Err(_)) => return Turn::Stop,
            Err(_) => release_if_stalled(link, offset),
        }
    }
}

fn release_if_stalled(link: &Link, offset: &mut u64) {
    let mut queue = link.queue();
    let is_stalled = queue
        .last_taken
        .is_none_or(|taken| taken.elapsed() >= STALL_RELEASE);
    if !is_stalled {
        return;
    }
    if let Some(first) = queue.chunks.front() {
        *offset = first.offset;
        queue.chunks.clear();
    }
}

fn read_at(file: &std::fs::File, offset: u64, wanted: usize) -> std::io::Result<Vec<u8>> {
    let mut buffer = vec![0_u8; wanted];
    let mut filled = 0;
    while filled < wanted {
        match file.read_at(&mut buffer[filled..], offset + filled as u64)? {
            0 => break,
            read => filled += read,
        }
    }
    buffer.truncate(filled);

    Ok(buffer)
}
