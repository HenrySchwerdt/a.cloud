export async function fetchBlob(url: string): Promise<Blob | null> {
  const response = await fetch(url, { credentials: 'same-origin' })
  return response.ok ? response.blob() : null
}
