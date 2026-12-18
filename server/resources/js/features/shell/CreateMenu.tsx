import { lazy, Suspense } from 'react'
import { useTemplateGallery, requestTemplateGallery, closeTemplateGallery } from '@/ui/hooks/useTemplateGallery'
import { LayoutTemplateIcon, PlusIcon } from 'lucide-react'
import { usePage } from '@inertiajs/react'
import { useT } from '@/i18n'
import { Button, IconButton } from '@/ui/Button'
import { useContributedNewEntries } from '@/ui/hooks/newEntries'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { creations } from './create'

const TemplateGallery = lazy(() => import('@/features/office/TemplateGallery').then((module) => ({ default: module.TemplateGallery })))

export function CreateMenu({ compact = false }: { compact?: boolean }) {
  const t = useT()
  const gallery = useTemplateGallery()
  const { props, url } = usePage()
  const path = new URL(url, 'http://local').pathname
  const contributed = useContributedNewEntries()
  const ids = new Set(contributed.map((entry) => entry.id))
  const global: MenuEntry[] = creations(props.calls)
    .filter((entry) => !ids.has(entry.id))
    .map((entry) => ({ id: entry.id, label: t(entry.label), icon: entry.icon, onSelect: () => entry.run({ t, path }) }))
  if (!ids.has('templates')) global.push({ id: 'templates', label: t('shell.template.title'), icon: LayoutTemplateIcon, onSelect: () => requestTemplateGallery(null) })
  const here = contributed.filter((entry) => entry.kind !== 'separator')
  const entries: MenuEntry[] = here.length > 0 ? [...here, { kind: 'separator', id: 'sep-global' }, ...global] : global
  const trigger = compact ? (
    <IconButton icon={PlusIcon} label={t('shell.new')} />
  ) : (
    <Button variant="filled" icon={PlusIcon}>
      {t('shell.new')}
    </Button>
  )
  return (
    <>
      <Menu align="end" entries={entries} trigger={trigger} />
      {gallery ? <Suspense fallback={null}><TemplateGallery key={gallery.parentId ?? 'root'} parentId={gallery.parentId} onClose={closeTemplateGallery} /></Suspense> : null}
    </>
  )
}
