import { router, usePage } from '@inertiajs/react'
import { call } from '@/http/client'
import { copyLink } from '@/ui/hooks/clipboard'
import { isApplePlatform } from '@/ui/hooks/platform'
import { ShareDialog } from '@/features/share'
import { Suspense, useReducer } from 'react'
import type { FileEntry } from '@/types/api'
import { OfficeEditorHost } from './OfficeEditorHost'
import { mergeDocsChange, type DocsChange, type DocsModel } from './docs/model'
import type { OfficeEditorProps } from './pageProps'
import { createHttpPort } from './port/httpPort'
import { createSession, type OfficeSession, type SessionActions } from './session'

const sessions = new WeakMap<OfficeEditorProps, OfficeSession<DocsModel, DocsChange>>()

function actionsFor(editor: OfficeEditorProps, openShare: () => void): SessionActions {
  const entry = editor.file
  return {
    toggleStar: () => router.put(`/files/${entry.id}/star`, { isStarred: !entry.isStarred }, { only: ['editor'], preserveScroll: true, preserveState: true }),
    share: openShare,
    copyLink: () => void copyLink(`/office/${entry.id}`),
    saveCopy: async (name, model) => {
      const created = await call<FileEntry>('post', `/office/${entry.id}/copy`, { parentId: editor.parentId ?? 0, name, model })
      return created.name
    },
    reload: () => router.reload(),
  }
}

function sessionFor(editor: OfficeEditorProps, userId: number, userName: string, openShare: () => void): OfficeSession<DocsModel, DocsChange> {
  const known = sessions.get(editor)
  if (known) return known
  const created = createSession<DocsModel, DocsChange>(
    {
      file: { id: String(editor.file.id), name: editor.file.name.replace(/\.[^.]+$/, ''), kind: 'docs', starred: editor.file.isStarred, folder: '' },
      user: { id: userId, name: userName },
      readOnly: editor.permission === 'view' || editor.readOnly !== null,
      revision: editor.revision,
      checkpointSeconds: editor.limits.checkpointSeconds,
      port: createHttpPort<DocsModel, DocsChange>(editor.file.id, (change) => change.build()),
      actions: actionsFor(editor, openShare),
      mediaUrl: (part) => `/office/${editor.file.id}/media?part=${encodeURIComponent(part)}`,
    },
    mergeDocsChange,
  )
  sessions.set(editor, created)
  return created
}

export function OfficePage({ editor }: { editor: OfficeEditorProps }) {
  const { props } = usePage()
  const [sharing, toggleSharing] = useReducer((open: boolean) => !open, false)
  const me = props.me
  const session = sessionFor(editor, me?.id ?? 0, me?.displayName ?? '', toggleSharing)
  return (
    <>
      <OfficeEditorHost kind="docs" session={session} apple={isApplePlatform()} />
      {sharing ? (
        <Suspense fallback={null}>
          <ShareDialog entry={editor.file} onClose={toggleSharing} />
        </Suspense>
      ) : null}
    </>
  )
}
