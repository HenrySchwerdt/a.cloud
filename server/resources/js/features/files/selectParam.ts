export function selectParam(url: string): number | null {
  const value = new URL(url, 'http://local').searchParams.get('select')
  if (value === null || !/^\d+$/.test(value)) return null
  const id = Number(value)
  return Number.isSafeInteger(id) ? id : null
}
