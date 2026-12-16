export function parseOpen(url: string): number | null {
  const value = Number(new URL(url, 'http://local').searchParams.get('open'))
  return Number.isInteger(value) && value > 0 ? value : null
}

export function withParams(url: string, open: number | null): string {
  const target = new URL(url, 'http://local')
  if (open === null) target.searchParams.delete('open')
  else target.searchParams.set('open', String(open))
  return `${target.pathname}${target.search}`
}
