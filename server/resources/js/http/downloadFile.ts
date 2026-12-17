export type DownloadOptions = { onProgress?: (received: number, total: number | null) => void; signal?: AbortSignal }

async function readAll(response: Response, options: DownloadOptions): Promise<Blob> {
  const length = Number(response.headers.get('content-length'))
  const total = Number.isFinite(length) && length > 0 ? length : null
  if (!response.body) return response.blob()
  const reader = response.body.getReader()
  const chunks: BlobPart[] = []
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    options.onProgress?.(received, total)
  }
  return new Blob(chunks, { type: response.headers.get('content-type') ?? undefined })
}

export async function downloadFile(url: string, fallbackName: string, options: DownloadOptions = {}): Promise<void> {
  const response = await fetch(url, { credentials: 'same-origin', signal: options.signal })
  if (!response.ok) throw new Error(String(response.status))
  const name = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? fallbackName
  const href = URL.createObjectURL(await readAll(response, options))
  const link = document.createElement('a')
  link.href = href
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(href)
}
