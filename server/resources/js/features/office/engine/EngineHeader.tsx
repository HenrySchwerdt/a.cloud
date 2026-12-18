import { router } from '@inertiajs/react'
import { ArrowLeftIcon, DownloadIcon, EllipsisVerticalIcon, FileIcon, FileTextIcon, PresentationIcon, PrinterIcon, SearchIcon, SheetIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { CollabPresence } from '@/features/collab/light'
import { useConnect } from '@/features/connect/light'
import { Button, IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { StatusChip } from '@/ui/kit'
import { isApplePlatform } from '@/ui/hooks/platform'
import { printPage } from '@/ui/hooks/saveText'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { triggerDownload } from '@/http/download'
import type { CollabParticipant } from '@/types/api'
import { HeaderActions } from '../shell/HeaderActions'
import { TitleBlock } from '../shell/TitleBlock'
import type { SaveStatus } from '../port/types'
import type { OfficeEditorProps } from '../pageProps'

type Props = {
  editor: OfficeEditorProps
  user: { id: number; name: string }
  status: SaveStatus
  readOnly: boolean
  roster: readonly CollabParticipant[]
  youConnection: string | null
  onPalette: () => void
  onShare: () => void
  onHistory: () => void
  onPresent: () => void
  onBack: () => void
  leaving: boolean
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot) : ''
}

function kindMark(kind: OfficeEditorProps['kind']) {
  if (kind === 'spreadsheet') return { icon: SheetIcon, tone: 'text-signal-green' }
  if (kind === 'presentation') return { icon: PresentationIcon, tone: 'text-signal-amber' }
  if (kind === 'pdf') return { icon: FileIcon, tone: 'text-signal-red' }
  return { icon: FileTextIcon, tone: 'text-signal-blue' }
}

const KEEP = { only: ['editor'], preserveScroll: true, preserveState: true }

export function EngineHeader({ editor, user, status, readOnly, roster, youConnection, onPalette, onShare, onHistory, onPresent, onBack, leaving }: Props) {
  const t = useT()
  const phone = useIsPhone()
  const connect = useConnect()
  const entry = editor.file
  const extension = extensionOf(entry.name)
  const parentId = editor.parentId
  const canRename = parentId !== undefined && editor.permission === 'edit'
  const mark = kindMark(editor.kind)
  const suite = connect.file({ id: entry.id, name: entry.name, link: `/office/${entry.id}` })
  const moreEntries: MenuEntry[] = [
    { id: 'download', label: t('office.cmd.download'), icon: DownloadIcon, onSelect: () => triggerDownload(`/files/${entry.id}/content?download=1`) },
    { id: 'print', label: t('office.cmd.print'), icon: PrinterIcon, onSelect: printPage },
    ...(suite.length > 0 ? [{ kind: 'separator' as const, id: 'sep-connect' }, ...suite] : []),
  ]
  return (
    <header className="flex h-toolbar flex-none items-center gap-1.5 border-b border-border bg-sidebar px-2 sm:gap-2 sm:px-3 print:hidden">
      <Button variant="text" compact icon={ArrowLeftIcon} aria-label={t('office.header.back')} onClick={onBack} disabled={leaving}>
        {phone ? null : t('office.header.back')}
      </Button>
      <Icon icon={mark.icon} size={18} className={`shrink-0 ${mark.tone}`} />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <TitleBlock
          compact={phone}
          file={{ id: String(entry.id), name: entry.name.slice(0, entry.name.length - extension.length), kind: editor.kind === 'spreadsheet' ? 'sheets' : editor.kind === 'presentation' ? 'slides' : 'docs', starred: entry.isStarred, folder: '' }}
          status={status}
          readOnly={readOnly}
          onRename={canRename ? (name) => router.post(`/files/${entry.id}/relocate`, { parentId, name: `${name}${extension}` }, KEEP) : undefined}
          onToggleStar={() => router.put(`/files/${entry.id}/star`, { isStarred: !entry.isStarred }, KEEP)}
        />
        {readOnly && !phone ? <StatusChip label={t('office.mode.view')} signal="gray" /> : null}
      </div>
      {editor.kind === 'presentation' ? <Button variant="outlined" compact icon={PresentationIcon} aria-label={t('office.deck.present')} onClick={onPresent}>{phone ? null : t('office.deck.present')}</Button> : null}
      {phone ? <Button variant="outlined" compact icon={SearchIcon} aria-label={t('office.header.searchCommands')} onClick={onPalette} /> : null}
      <HeaderActions
        compact={phone}
        user={user}
        showHistory
        onHistory={onHistory}
        onShare={onShare}
        extra={
          <>
            <CollabPresence participants={roster} youConnection={youConnection} />
            <Button variant="outlined" compact icon={SearchIcon} className="bg-background font-normal text-muted-foreground" onClick={onPalette}>
              {t('office.header.searchCommands')}
              <kbd className="ml-1 rounded-sm border border-border bg-sidebar px-1 font-sans text-xs text-subtle">{isApplePlatform() ? '⌘K' : 'Ctrl K'}</kbd>
            </Button>
            <Menu align="end" trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('office.toolbar.more')} />} entries={moreEntries} />
          </>
        }
      />
    </header>
  )
}
