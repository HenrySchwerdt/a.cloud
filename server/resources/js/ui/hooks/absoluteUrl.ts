export function absoluteUrl(path: string): string {
  return typeof location === 'undefined' ? path : new URL(path, location.origin).toString()
}
