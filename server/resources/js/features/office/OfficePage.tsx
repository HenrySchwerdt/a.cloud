import { router, usePage } from '@inertiajs/react'
import { Suspense, useReducer } from 'react'
import { call } from '@/http/client'
import { useT } from '@/i18n'
import { copyLink } from '@/ui/hooks/clipboard'
import { isApplePlatform } from '@/ui/hooks/platform'
import { ShareDialog } from '@/features/share'
import { triggerDownload } from '@/http/download'
import { VersionsDialog } from './shell/VersionsDialog'
import type { FileEntry } from '@/types/api'
import { OfficeEditorHost } from './OfficeEditorHost'
import { mergeDocsChange, type DocsChange, type DocsModel } from './docs/model'
import type { OfficeEditorProps } from './pageProps'
import { createHttpPort } from './port/httpPort'
import { createSession, type OfficeSession, type SessionActions } from './session'
import { mergeSheetsChange, type SheetsChange, type SheetsModel } from './sheets/model'

type Session = { kind: 'docs'; session: OfficeSession<DocsModel, DocsChange> } | { kind: 'sheets'; session: OfficeSession<SheetsModel, SheetsChange> }
const sessions = new Map<number, Session>()

function forget(id: number): void {
  sessions.delete(id)
}

type Panel = 'share' | 'versions' | null

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot) : ''
}

function actionsFor(editor: OfficeEditorProps, open: (panel: Panel) => void): SessionActions {
  const entry = editor.file
  const parentId = editor.parentId
  return {
    ...(parentId === undefined || editor.permission !== 'edit'
      ? {}
      : {
          rename: (name: string) =>
            router.post(`/files/${entry.id}/relocate`, { parentId, name: `${name}${extensionOf(entry.name)}` }, { only: ['editor'], preserveScroll: true, preserveState: true, onSuccess: () => sessions.get(entry.id)?.session.setFile({ name: `${name}${extensionOf(entry.name)}` }) }),
        }),
    download: () => triggerDownload(`/files/${entry.id}/content?download=1`),
    showHistory: () => open('versions'),
    toggleStar: () => {
      const starred = !(sessions.get(entry.id)?.session.getFile().starred ?? entry.isStarred)
      router.put(`/files/${entry.id}/star`, { isStarred: starred }, { only: ['editor'], preserveScroll: true, preserveState: true, onSuccess: () => sessions.get(entry.id)?.session.setFile({ starred }) })
    },
    share: () => open('share'),
    copyLink: () => void copyLink(`/office/${entry.id}`),
    saveCopy: async (name, model) => {
      const created = await call<FileEntry>('post', `/office/${entry.id}/copy`, { parentId: parentId ?? 0, name, model })
      return created.name
    },
    reload: () => {
      forget(entry.id)
      router.reload()
    },
  }
}

function sessionFor(editor: OfficeEditorProps, userId: number, userName: string, open: (panel: Panel) => void): Session | null {
  const known = sessions.get(editor.file.id)
  if (known) return known
  const base = {
    file: { id: String(editor.file.id), name: editor.file.name.replace(/\.[^.]+$/, ''), starred: editor.file.isStarred, folder: '' },
    user: { id: userId, name: userName },
    readOnly: editor.permission === 'view' || editor.readOnly !== null,
    revision: editor.revision,
    checkpointSeconds: editor.limits.checkpointSeconds,
    actions: actionsFor(editor, open),
    mediaUrl: (part: string) => `/office/${editor.file.id}/media?part=${encodeURIComponent(part)}`,
  }
  let created: Session
  if (editor.kind === 'document') {
    created = { kind: 'docs', session: createSession<DocsModel, DocsChange>({
      ...base, file: { ...base.file, kind: 'docs' },
      port: createHttpPort<DocsModel, DocsChange>(editor.file.id, (change) => change.build()),
    }, mergeDocsChange) }
  } else if (editor.kind === 'spreadsheet') {
    created = { kind: 'sheets', session: createSession<SheetsModel, SheetsChange>({
      ...base, file: { ...base.file, kind: 'sheets' },
      port: createHttpPort<SheetsModel, SheetsChange>(editor.file.id, (change) => change, true),
    }, mergeSheetsChange) }
  } else return null
  sessions.set(editor.file.id, created)
  return created
}

export function OfficePage({ editor }: { editor: OfficeEditorProps }) {
  const { props } = usePage()
  const t = useT()
  const [panel, setPanel] = useReducer((_: Panel, next: Panel) => next, null)
  const me = props.me
  const current = sessionFor(editor, me?.id ?? 0, me?.displayName ?? '', setPanel)
  if (!current) return <p className="p-8 text-base text-muted-foreground">{t('office.presentation.unavailable')}</p>
  return (
    <>
      {current.kind === 'docs'
        ? <OfficeEditorHost kind="docs" session={current.session} apple={isApplePlatform()} />
        : <OfficeEditorHost kind="sheets" session={current.session} apple={isApplePlatform()} />}
      {panel === 'share' ? <Suspense fallback={null}><ShareDialog entry={editor.file} onClose={() => setPanel(null)} /></Suspense> : null}
      {panel === 'versions' ? <VersionsDialog fileId={editor.file.id} canRestore={editor.permission === 'edit'} onClose={() => setPanel(null)} onRestored={() => { forget(editor.file.id); router.reload() }} /> : null}
    </>
  )
}
