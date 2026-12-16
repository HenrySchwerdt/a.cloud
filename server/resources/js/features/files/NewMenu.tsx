import { Suspense, lazy, useRef, useState } from 'react'
import { router, usePage } from '@inertiajs/react'
import type { FolderView } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { FilePicker } from '@/ui/FilePicker'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { fromFileList, uploads } from '@/features/upload'
import { FileTextIcon, FileUpIcon, FolderPlusIcon, FolderUpIcon, PlusIcon, SheetIcon } from 'lucide-react'
const NewFolderDialog = lazy(() => import('./NewFolderDialog').then((module) => ({ default: module.NewFolderDialog })))

type Props = { variant: 'raised' | 'fab' }

export function NewMenu({ variant }: Props) {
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
        { id: 'document', label: t('kind.doc'), icon: FileTextIcon, onSelect: () => createOffice('document') },
        { id: 'spreadsheet', label: t('kind.sheet'), icon: SheetIcon, onSelect: () => createOffice('spreadsheet') },
        { kind: 'separator', id: 'sep' },
        { id: 'files', label: t('files.new.upload'), icon: FileUpIcon, onSelect: () => filesRef.current?.click() },
        { id: 'dir', label: t('files.new.uploadFolder'), icon: FolderUpIcon, onSelect: () => folderRef.current?.click() },
      ]
    : [{ kind: 'heading', id: 'hint', label: t('files.new.hint') }]

  const pick = (files: FileList) => {
    if (parentId !== null) uploads.add(fromFileList(files), parentId)
  }

  return (
    <>
      <Menu
        trigger={
          <Button variant={variant} icon={PlusIcon}>
            {t('files.new')}
          </Button>
        }
        entries={entries}
      />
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
