type LinkOptions = { download?: boolean; target?: string }

export function isRouterHref(href: string, { download, target }: LinkOptions = {}): boolean {
  if (download) return false
  if (target !== undefined && target !== '_self') return false
  return href.startsWith('/') && !href.startsWith('//')
}

export function isSafeHref(href: string): boolean {
  const trimmed = href.trim()
  if (trimmed === '') return false
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true
  try {
    const scheme = new URL(trimmed).protocol
    return scheme === 'https:' || scheme === 'http:' || scheme === 'mailto:'
  } catch {
    return false
  }
}
