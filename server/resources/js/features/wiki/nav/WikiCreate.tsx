import { useState } from 'react'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { NewPageDialog } from '../dialogs/NewPageDialog'
import { NewSpaceDialog } from '../dialogs/NewSpaceDialog'
import { canEdit, useWikiFrame } from '../model/context'
import { PlusIcon } from 'lucide-react'

export function WikiCreate({ variant }: { variant: 'raised' | 'fab' }) {
  const t = useT()
  const { space, page } = useWikiFrame()
  const [open, setOpen] = useState(false)
  const inSpace = space !== null && canEdit(space.role) && !space.archived
  if (variant === 'raised' && !inSpace) return null
  return (
    <>
      <Button variant={variant} icon={PlusIcon} onClick={() => setOpen(true)}>
        {inSpace ? t('wiki.page.new') : t('wiki.space.new')}
      </Button>
      {open && inSpace ? <NewPageDialog space={space} parent={page?.id ?? null} onClose={() => setOpen(false)} /> : null}
      {open && !inSpace ? <NewSpaceDialog onClose={() => setOpen(false)} /> : null}
    </>
  )
}
