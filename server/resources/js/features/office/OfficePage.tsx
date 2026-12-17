import { router, usePage } from '@inertiajs/react'
import { lazy, Suspense, useReducer } from 'react'
import { call } from '@/http/client'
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
import { storeOf } from './slides/storeFor'
import { mergeSlidesChange, type SlidesChange, type SlidesModel } from './slides/model'
import { createSlidesPort } from './slides/port'

const EnginePage = lazy(() => import('./engine/EnginePage'))

type Session = { kind: 'docs'; session: OfficeSession<DocsModel, DocsChange> } | { kind: 'sheets'; session: OfficeSession<SheetsModel, SheetsChange> } | { kind: 'slides'; session: OfficeSession<SlidesModel, SlidesChange> }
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

function sessionFor(editor: OfficeEditorProps, userId: number, userName: string, open: (panel: Panel) => void): Session {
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
  } else {
    created = { kind: 'slides', session: createSession<SlidesModel, SlidesChange>({
      ...base, file: { ...base.file, kind: 'slides' },
      port: createSlidesPort(editor.file.id, (saved) => { const known = sessions.get(editor.file.id); if (known) storeOf(known.session)?.remap(saved.idMap ?? {}) }),
    }, mergeSlidesChange) }
  }
  sessions.set(editor.file.id, created)
  return created
}

export function OfficePage({ editor }: { editor: OfficeEditorProps }) {
  const { url } = usePage()
  const core = (editor.kind === 'document' || editor.kind === 'spreadsheet') && new URLSearchParams(url.split('?')[1] ?? '').get('core') === '1'
  return core ? <Suspense fallback={null}><EnginePage editor={editor} /></Suspense> : <ClassicPage editor={editor} />
}

function ClassicPage({ editor }: { editor: OfficeEditorProps }) {
  const { props } = usePage()
  const [panel, setPanel] = useReducer((_: Panel, next: Panel) => next, null)
  const me = props.me
  const current = sessionFor(editor, me?.id ?? 0, me?.displayName ?? '', setPanel)
  return (
    <>
      {current.kind === 'docs' ? <OfficeEditorHost kind="docs" session={current.session} apple={isApplePlatform()} /> : null}
      {current.kind === 'sheets' ? <OfficeEditorHost kind="sheets" session={current.session} apple={isApplePlatform()} /> : null}
      {current.kind === 'slides' ? <OfficeEditorHost kind="slides" session={current.session} apple={isApplePlatform()} /> : null}
      {panel === 'share' ? <Suspense fallback={null}><ShareDialog entry={editor.file} onClose={() => setPanel(null)} /></Suspense> : null}
      {panel === 'versions' ? <VersionsDialog fileId={editor.file.id} canRestore={editor.permission === 'edit'} onClose={() => setPanel(null)} onRestored={() => { forget(editor.file.id); router.reload() }} /> : null}
    </>
  )
}
