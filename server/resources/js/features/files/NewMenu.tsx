import { Suspense, lazy, useRef, useState } from 'react'
import { router, usePage } from '@inertiajs/react'
import type { FolderView } from '@/types/api'
import { useT } from '@/i18n'
import { FilePicker } from '@/ui/FilePicker'
import { useContributeNewEntries } from '@/ui/hooks/newEntries'
import type { MenuEntry } from '@/ui/Menu'
import { fromFileList, uploads } from '@/features/upload'
import { FileTextIcon, FileUpIcon, FolderPlusIcon, FolderUpIcon, SheetIcon } from 'lucide-react'
const NewFolderDialog = lazy(() => import('./NewFolderDialog').then((module) => ({ default: module.NewFolderDialog })))

export function NewMenu() {
  const t = useT()
  const { props } = usePage<{ view?: FolderView }>()
  const parentId = props.view?.folder.id ?? null
  const [folderDialog, setFolderDialog] = useState(false)
  const filesRef = useRef<HTMLInputElement>(null)
  const folderRef = useRef<HTMLInputElement>(null)
  const canWrite = parentId !== null && props.view?.folder.canEdit !== false
  const createOffice = (kind: 'document' | 'spreadsheet') => {
    if (parentId === null) return
    router.post('/office', { parentId, kind, name: t(kind === 'document' ? 'office.untitled.docs' : 'office.untitled.sheets') })
  }

  const entries: MenuEntry[] = canWrite
    ? [
        { id: 'folder', label: t('files.new.folder'), icon: FolderPlusIcon, onSelect: () => setFolderDialog(true) },
        { id: 'document', label: t('shell.new.document'), icon: FileTextIcon, onSelect: () => createOffice('document') },
        { id: 'spreadsheet', label: t('shell.new.spreadsheet'), icon: SheetIcon, onSelect: () => createOffice('spreadsheet') },
        { id: 'files', label: t('files.new.upload'), icon: FileUpIcon, onSelect: () => filesRef.current?.click() },
        { id: 'dir', label: t('files.new.uploadFolder'), icon: FolderUpIcon, onSelect: () => folderRef.current?.click() },
      ]
    : []

  const pick = (files: FileList) => {
    if (parentId !== null) uploads.add(fromFileList(files), parentId)
  }

  useContributeNewEntries('files', entries)

  return (
    <>
      <FilePicker ref={filesRef} multiple onFiles={pick} />
      <FilePicker ref={folderRef} directory onFiles={pick} />
      {folderDialog && parentId !== null ? (
        <Suspense fallback={null}>
          <NewFolderDialog parentId={parentId} onClose={() => setFolderDialog(false)} />
        </Suspense>
      ) : null}
    </>
  )
}
