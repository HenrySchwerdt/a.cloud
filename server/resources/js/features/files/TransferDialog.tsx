import { Suspense, startTransition, useState } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import { ListAction } from '@/ui/kit'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { IconButton } from '@/ui/Button'
import { Skeleton } from '@/ui/Skeleton'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { useResource } from '@/http/resource'
import { childrenCache, loaders } from '@/http/resources'
import type { TransferMode } from './dialogState'
import { copyEntries, moveEntries } from './fileVisits'
import { ArrowLeftIcon } from 'lucide-react'

type Props = { entries: readonly FileEntry[]; mode: TransferMode; startId: number; onClose: () => void }

type BrowserProps = {
  folderId: number
  moving: ReadonlySet<number>
  disableAt: number | null
  onOpen: (id: number) => void
  onChoose: (target: { id: number; name: string }) => void
}

function Browser({ folderId, moving, disableAt, onOpen, onChoose }: BrowserProps) {
  const t = useT()
  const view = useResource(childrenCache, String(folderId), loaders.children(folderId))
  const parent = view.crumbs[view.crumbs.length - 2]
  const folders = view.entries.filter((entry) => entry.isDir)
  const blocked = view.crumbs.some((crumb) => moving.has(crumb.id))
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        {parent ? <IconButton icon={ArrowLeftIcon} label={t('common.back')} onClick={() => onOpen(parent.id)} /> : null}
        <Typography variant="subtitle1">{view.crumbs.length === 1 ? t('nav.myFiles') : view.folder.name}</Typography>
      </Box>
      <List className="scroll-thin" disablePadding sx={{ height: 240, overflowY: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
        {folders.map((folder) => {
          const disabled = moving.has(folder.id)
          return (
            <ListItem key={folder.id} disablePadding>
              <ListAction disabled={disabled} onClick={() => onOpen(folder.id)} variant="compact">
                <ListItemIcon>
                  <FileTypeIcon mime={folder.mime} name={folder.name} isDir />
                </ListItemIcon>
                <ListItemText primary={folder.name} />
              </ListAction>
            </ListItem>
          )
        })}
        {folders.length === 0 ? (
          <Typography color="text.secondary" sx={{ p: 2 }}>
            {t('files.transfer.noFolders')}
          </Typography>
        ) : null}
      </List>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
        <Button
          variant="filled"
          disabled={blocked || view.folder.id === disableAt}
          onClick={() => onChoose({ id: view.folder.id, name: view.crumbs.length === 1 ? t('nav.myFiles') : view.folder.name })}
        >
          {t('files.transfer.here')}
        </Button>
      </Box>
    </>
  )
}

export function TransferDialog({ entries, mode, startId, onClose }: Props) {
  const t = useT()
  const [browsing, setBrowsing] = useState<number | null>(null)
  const folderId = browsing ?? startId
  const moving = new Set(entries.map((entry) => entry.id))
  const choose = (target: { id: number; name: string }) => {
    if (mode === 'move') moveEntries(entries, startId, target.id, target.name)
    else copyEntries(entries, target.id, target.id === startId)
    onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={mode === 'move' ? t.plural('files.move.title', entries.length) : t.plural('files.copy.title', entries.length)}
      width={480}
      actions={<Button onClick={onClose}>{t('common.cancel')}</Button>}
    >
      <Suspense fallback={<Skeleton height={220} />}>
        <Browser
          folderId={folderId}
          moving={moving}
          disableAt={mode === 'move' ? startId : null}
          onOpen={(id) => startTransition(() => setBrowsing(id))}
          onChoose={choose}
        />
      </Suspense>
    </Dialog>
  )
}
