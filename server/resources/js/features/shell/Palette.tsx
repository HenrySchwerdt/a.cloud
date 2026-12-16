import { useState } from 'react'
import { router, usePage } from '@inertiajs/react'
import type { SearchAnswer } from '@/types/api'
import { visibleApps } from '@/apps/registry'
import { APP_GLYPHS } from '@/apps/icons'
import { call } from '@/http/client'
import { withQuery } from '@/http/url'
import { useFormat, useT } from '@/i18n'
import { CommandPalette, type PaletteGroup, type PaletteItem } from '@/ui/CommandPalette'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'
import { creations } from './create'
import { openOverlay, useOverlay } from './overlays'
import { useRecent } from '@/ui/hooks/recentItems'
import { CalendarDaysIcon, FileIcon, FileTextIcon, FolderIcon, HistoryIcon, SearchIcon } from 'lucide-react'

const EMPTY: SearchAnswer = { files: [], people: [], events: [], pages: [], late: [], groups: [], facets: { kinds: [], people: [], dates: [] }, parsed: [], semantic: false, reranked: false, tookMs: 0, nextCursor: null }
const MIN_QUERY = 2

function matching<T extends { label: string }>(items: T[], query: string): T[] {
  const needle = query.trim().toLowerCase()
  return needle === '' ? items : items.filter((item) => item.label.toLowerCase().includes(needle))
}

export function Palette() {
  const t = useT()
  const format = useFormat()
  const { props, url } = usePage()
  const path = new URL(url, 'http://local').pathname
  const open = useOverlay() === 'palette'
  const [query, setQuery] = useState('')
  const recent = useRecent()
  const text = query.trim()
  const answer = useAsyncResult<SearchAnswer>(text.length >= MIN_QUERY ? text : null, (q) => call<SearchAnswer>('get', withQuery('/search', { q, limit: 5 })), EMPTY, 180)
  const found = text.length >= MIN_QUERY ? answer : EMPTY

  const go = (href: string) => () => router.visit(href)
  const apps: PaletteItem[] = matching(
    visibleApps(props.me?.isAdmin === true, props.calls).map((app) => ({ id: app.id, label: t(app.label), icon: APP_GLYPHS[app.id], onSelect: go(app.home) })),
    query,
  )
  const create = matching(
    creations(props.calls).map((entry) => ({ id: entry.id, label: `${t('shell.new')}: ${t(entry.label)}`, icon: entry.icon, onSelect: () => entry.run({ t, path }) })),
    query,
  )
  const groups: PaletteGroup[] = [
    { id: 'recent', heading: t('shell.palette.recent'), items: text === '' ? recent.slice(0, 5).map((item) => ({ id: item.href, label: item.title, icon: HistoryIcon, onSelect: go(item.href) })) : [] },
    {
      id: 'search',
      heading: t('shell.search'),
      items: text === '' ? [] : [{ id: 'files', label: t('nav.title.searchFor', { q: text }), icon: SearchIcon, onSelect: () => router.get('/files/search', { q: text }) }],
    },
    {
      id: 'files',
      heading: t('shell.palette.files'),
      items: found.files.map((entry) => ({ id: String(entry.id), label: entry.name, icon: entry.isDir ? FolderIcon : FileIcon, hint: format.modified(entry.modifiedAt), onSelect: go(entry.isDir ? `/files/folders/${entry.id}` : `/files/folders/${entry.id}?open=${entry.id}`) })),
    },
    {
      id: 'pages',
      heading: t('shell.palette.pages'),
      items: found.pages.map((page) => ({ id: String(page.id), label: page.title, icon: FileTextIcon, hint: page.spaceName, onSelect: go(`/wiki/pages/${page.id}`) })),
    },
    {
      id: 'events',
      heading: t('shell.palette.events'),
      items: found.events.map((hit) => ({ id: hit.event.id, label: hit.event.title, icon: CalendarDaysIcon, hint: format.modified(Math.floor(hit.occurrence.startMs / 1000)), onSelect: go('/calendar') })),
    },
    { id: 'create', heading: t('shell.palette.create'), items: create },
    { id: 'go', heading: t('shell.palette.go'), items: apps },
  ].filter((group) => group.items.length > 0)

  return (
    <CommandPalette
      open={open}
      onOpenChange={(next) => {
        openOverlay(next ? 'palette' : null)
        if (!next) setQuery('')
      }}
      title={t('shell.palette.title')}
      placeholder={t('shell.palette.placeholder')}
      empty={t('shell.palette.empty')}
      query={query}
      onQueryChange={setQuery}
      groups={groups}
    />
  )
}
