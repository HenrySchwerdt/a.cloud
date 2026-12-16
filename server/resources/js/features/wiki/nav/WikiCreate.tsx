import { useState } from 'react'
import { useT } from '@/i18n'
import { useContributeNewEntries } from '@/ui/hooks/newEntries'
import { NewPageDialog } from '../dialogs/NewPageDialog'
import { NewSpaceDialog } from '../dialogs/NewSpaceDialog'
import { canEdit, useWikiFrame } from '../model/context'
import { FilePlusIcon } from 'lucide-react'

export function WikiCreate() {
  const t = useT()
  const { space, page } = useWikiFrame()
  const [open, setOpen] = useState(false)
  const inSpace = space !== null && canEdit(space.role) && !space.archived
  useContributeNewEntries('wiki', [{ id: inSpace ? 'wiki-page' : 'wiki-space', label: inSpace ? t('wiki.page.new') : t('wiki.space.new'), icon: FilePlusIcon, onSelect: () => setOpen(true) }])
  return (
    <>
      {open && inSpace ? <NewPageDialog space={space} parent={page?.id ?? null} onClose={() => setOpen(false)} /> : null}
      {open && !inSpace ? <NewSpaceDialog onClose={() => setOpen(false)} /> : null}
    </>
  )
}
