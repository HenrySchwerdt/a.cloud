import { useSyncExternalStore } from 'react'
import type { DocsEngine } from '@/features/office'
import { useT } from '@/i18n'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'
import { SuggestMenu, type Suggestion } from '@/ui/SuggestMenu'
import { insertMention, insertPageLink } from './blocks'
import { SLASH_ITEMS, matches, runSlash, type SlashActions } from './slash'
import { findPages, findPeople } from './suggest'
import type { TriggerStore } from './trigger'

type Props = { engine: DocsEngine; store: TriggerStore; actions: SlashActions; mentions: boolean }

const NONE: readonly Suggestion[] = []

export function TriggerMenus({ engine, store, actions, mentions }: Props) {
  const t = useT()
  const { trigger, active } = useSyncExternalStore(store.subscribe, store.get, store.get)
  const kind = trigger?.kind ?? null
  const query = trigger?.query ?? ''
  const people = useAsyncResult(kind === 'mention' && mentions ? query : null, findPeople, [])
  const pages = useAsyncResult(kind === 'page' ? query : null, findPages, [])
  const slash = SLASH_ITEMS.filter((item) => (item.id !== 'attach' || actions.attach !== undefined) && matches(item, t(item.label), query))
  const needle = query.trim().toLowerCase()
  const ordered = needle ? [...slash].sort((left, right) => Number(!t(left.label).toLowerCase().startsWith(needle)) - Number(!t(right.label).toLowerCase().startsWith(needle))) : slash
  const items: readonly Suggestion[] =
    kind === 'slash' ? ordered.map((item) => ({ id: item.id, label: t(item.label), description: t(item.hint), icon: item.icon, group: t(item.group) })) : kind === 'mention' ? people : kind === 'page' ? pages : NONE
  store.setCount(items.length)
  const pick = (index: number) => {
    if (!trigger) return
    const range = { from: trigger.from, to: trigger.to }
    if (trigger.kind === 'slash') {
      const item = ordered[index]
      if (item) runSlash(engine, item, range, actions)
    } else if (trigger.kind === 'mention') {
      const found = people[index]
      if (found) engine.exec(insertMention(found.person.id, found.person.name, range))
    } else {
      const found = pages[index]
      if (found) engine.exec(insertPageLink(`/wiki/pages/${found.page.id}`, found.page.title, range))
    }
    store.dismiss()
  }
  store.onChoose(pick)
  const label = kind === 'mention' ? t('rt.mention.label') : kind === 'page' ? t('rt.page.label') : t('rt.slash.label')
  const empty = kind === 'slash' ? t('rt.slash.empty') : kind === 'mention' ? t('rt.mention.empty') : t('rt.page.empty')
  return <SuggestMenu open={trigger !== null && (kind !== 'mention' || mentions)} rect={trigger?.rect ?? null} label={label} items={items} active={Math.min(active, Math.max(0, items.length - 1))} emptyText={empty} onPick={pick} onHover={(index) => store.setActive(index)} />
}
