export type NavKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End' | 'PageUp' | 'PageDown'

export const NAV_KEYS: readonly string[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']

export function isNavKey(key: string): key is NavKey {
  return NAV_KEYS.includes(key)
}

export function nextIndex(current: number, key: NavKey, count: number, columns: number, pageSize: number): number {
  if (count === 0) return -1
  const last = count - 1
  const clamp = (value: number) => Math.min(last, Math.max(0, value))
  if (current < 0) return key === 'End' ? last : 0
  switch (key) {
    case 'ArrowDown':
      return columns === 1 ? clamp(current + 1) : current + columns > last ? current : current + columns
    case 'ArrowUp':
      return columns === 1 ? clamp(current - 1) : current - columns < 0 ? current : current - columns
    case 'ArrowRight':
      return columns === 1 ? current : clamp(current + 1)
    case 'ArrowLeft':
      return columns === 1 ? current : clamp(current - 1)
    case 'Home':
      return 0
    case 'End':
      return last
    case 'PageDown':
      return clamp(current + pageSize * columns)
    case 'PageUp':
      return clamp(current - pageSize * columns)
  }
}
