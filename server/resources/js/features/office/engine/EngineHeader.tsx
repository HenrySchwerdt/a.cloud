import { router } from '@inertiajs/react'
import { ArrowLeftIcon, PresentationIcon, SearchIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { CollabPresence } from '@/features/collab/light'
import { Button } from '@/ui/Button'
import { isApplePlatform } from '@/ui/hooks/platform'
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

const KEEP = { only: ['editor'], preserveScroll: true, preserveState: true }

export function EngineHeader({ editor, user, status, readOnly, roster, youConnection, onPalette, onShare, onHistory, onPresent, onBack, leaving }: Props) {
  const t = useT()
  const phone = useIsPhone()
  const entry = editor.file
  const extension = extensionOf(entry.name)
  const parentId = editor.parentId
  const canRename = parentId !== undefined && editor.permission === 'edit'
  return (
    <header className="flex flex-none items-center gap-2 border-b border-border px-3 py-2 sm:gap-3 sm:px-6">
      <Button variant="text" compact icon={ArrowLeftIcon} aria-label={t('office.header.back')} onClick={onBack} disabled={leaving}>
        {phone ? null : t('office.header.back')}
      </Button>
      <div className="min-w-0 flex-1">
        <TitleBlock
          compact={phone}
          file={{ id: String(entry.id), name: entry.name.slice(0, entry.name.length - extension.length), kind: editor.kind === 'spreadsheet' ? 'sheets' : editor.kind === 'presentation' ? 'slides' : 'docs', starred: entry.isStarred, folder: '' }}
          status={status}
          readOnly={readOnly}
          onRename={canRename ? (name) => router.post(`/files/${entry.id}/relocate`, { parentId, name: `${name}${extension}` }, KEEP) : undefined}
          onToggleStar={() => router.put(`/files/${entry.id}/star`, { isStarred: !entry.isStarred }, KEEP)}
        />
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
            <Button variant="outlined" compact icon={SearchIcon} onClick={onPalette}>
              {t('office.header.searchCommands')}
              <kbd className="ml-1 rounded-sm border border-border px-1 text-xs text-muted-foreground">{isApplePlatform() ? '⌘ K' : 'Ctrl K'}</kbd>
            </Button>
            <Button variant="text" compact onClick={() => triggerDownload(`/files/${entry.id}/content?download=1`)}>
              {t('office.cmd.download')}
            </Button>
          </>
        }
      />
    </header>
  )
}
