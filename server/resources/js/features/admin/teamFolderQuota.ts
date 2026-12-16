const GIGABYTE = 1000 ** 3

export function bytesFromGigabytes(text: string): number | null {
  const value = Number(text)
  if (text.trim() === '' || !Number.isFinite(value) || value < 0) return null
  return Math.round(value * GIGABYTE)
}

export function gigabytesFromBytes(bytes: number | null): string {
  return bytes === null ? '' : String(Math.round((bytes / GIGABYTE) * 100) / 100)
}
