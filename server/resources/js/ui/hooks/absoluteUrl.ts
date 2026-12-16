export function absoluteUrl(path: string): string {
  return new URL(path, location.origin).toString()
}
