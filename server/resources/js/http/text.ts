import { ResourceCache } from './resource'

export const textCache = new ResourceCache<string>()

const MAX_TEXT_BYTES = 512 * 1024

export async function loadText(url: string): Promise<string> {
  const response = await fetch(url, { headers: { Range: `bytes=0-${MAX_TEXT_BYTES - 1}` } })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.text()
}
