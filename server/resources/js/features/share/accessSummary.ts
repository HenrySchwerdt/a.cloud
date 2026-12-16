import type { Translator } from '@/i18n'
import type { Formatter } from '@/i18n/format'
import type { Person, ShareView } from '@/types/api'

const MAX_NAMES = 2

function firstName(person: Person): string {
  return person.displayName.split(/\s+/)[0] ?? person.displayName
}

export function accessSummary(owner: Person, ownerIsMe: boolean, shares: readonly ShareView[], t: Translator, format: Formatter): string {
  const named = shares.flatMap((share) => {
    if (share.grantee.kind === 'user') return [{ name: firstName(share.grantee.person), editor: share.role === 'editor' }]
    if (share.grantee.kind === 'group') return [{ name: share.grantee.name, editor: share.role === 'editor' }]
    return []
  })
  const hasLink = shares.some((share) => share.grantee.kind === 'link')
  const parts: string[] = []
  if (named.length === 0 && !hasLink) return ownerIsMe ? t('share.summary.private') : t('share.summary.privateOther', { name: firstName(owner) })
  if (named.length > 0) {
    const shown = named.slice(0, MAX_NAMES).map((item) => item.name)
    const rest = named.length - shown.length
    const names = rest > 0 ? [...shown, t.plural('share.summary.others', rest)] : shown
    const editors = named.filter((item) => item.editor).length
    const rights = editors === 0 ? t('share.summary.viewOnly') : editors === named.length ? t('share.summary.canEdit') : t('share.summary.someEdit')
    parts.push(`${t('share.summary.sharedWith', { names: format.list(names) })} (${rights})`)
  }
  if (hasLink) parts.push(t('share.summary.link'))
  return parts.join(' · ')
}
