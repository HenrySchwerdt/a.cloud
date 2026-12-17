import type { Dialog } from './dialogState'
import { EmptyTrashDialog, PurgeDialog } from './ConfirmDialogs'
import { NewFolderDialog } from './NewFolderDialog'
import { RenameDialog } from './RenameDialog'
import { ShortcutsDialog } from './ShortcutsDialog'
import { TransferDialog } from './TransferDialog'

type Props = { dialog: Dialog; parentId: number | null; onClose: () => void }

export default function FileDialogs({ dialog, parentId, onClose }: Props) {
  switch (dialog.kind) {
    case 'none':
    case 'share':
    case 'shareMany':
      return null
    case 'rename':
      return parentId === null ? null : <RenameDialog entry={dialog.entry} parentId={parentId} onClose={onClose} />
    case 'newFolder':
      return parentId === null ? null : <NewFolderDialog parentId={parentId} onClose={onClose} />
    case 'transfer':
      return parentId === null ? null : <TransferDialog entries={dialog.entries} mode={dialog.mode} startId={parentId} onClose={onClose} />
    case 'purge':
      return <PurgeDialog entries={dialog.entries} onClose={onClose} />
    case 'emptyTrash':
      return <EmptyTrashDialog onClose={onClose} />
    case 'shortcuts':
      return <ShortcutsDialog onClose={onClose} />
  }
}
