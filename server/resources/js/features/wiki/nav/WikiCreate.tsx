import { useState } from 'react'
import { useT } from '@/i18n'
import { useIntent } from '@/features/connect/light'
import { useAppPrimary, useAppSettings } from '@/ui/hooks/appBar'
import { useContributeNewEntries } from '@/ui/hooks/newEntries'
import { visit } from '../data/api'
import { NewPageDialog } from '../dialogs/NewPageDialog'
import { NewSpaceDialog } from '../dialogs/NewSpaceDialog'
import { canEdit, useWikiFrame } from '../model/context'
import { FilePlusIcon, FolderPlusIcon } from 'lucide-react'

export function WikiCreate() {
  const t = useT()
  const { space, page } = useWikiFrame()
  const [open, setOpen] = useState(false)
  const inSpace = space !== null && canEdit(space.role) && !space.archived
  useAppPrimary(
    inSpace
      ? { label: t('wiki.page.new'), icon: FilePlusIcon, run: () => setOpen(true) }
      : { label: t('wiki.space.new'), icon: FolderPlusIcon, run: () => setOpen(true) },
  )
  useAppSettings(space && space.role === 'admin' ? () => visit(`/wiki/spaces/${space.key}/settings`) : null)
  useIntent('wiki', () => setOpen(true))
  useContributeNewEntries('wiki', inSpace ? [{ id: 'wiki-page', label: t('wiki.page.new'), icon: FilePlusIcon, onSelect: () => setOpen(true) }] : [])
  return (
    <>
      {open && inSpace ? <NewPageDialog space={space} parent={page?.id ?? null} onClose={() => setOpen(false)} /> : null}
      {open && !inSpace ? <NewSpaceDialog onClose={() => setOpen(false)} /> : null}
    </>
  )
}
