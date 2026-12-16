type LinkOptions = { download?: boolean; target?: string }

export function isRouterHref(href: string, { download, target }: LinkOptions = {}): boolean {
  if (download) return false
  if (target !== undefined && target !== '_self') return false
  return href.startsWith('/') && !href.startsWith('//')
}
