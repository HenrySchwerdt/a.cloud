import { use, useState } from 'react'
import { PresentationIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { SLIDES_COMMANDS } from '../commands/definitions'
import type { CommandHandlers } from '../commands/types'
import { useLeaveFlush } from '../port/useLeaveFlush'
import { useSaveStatus } from '../port/useSaveController'
import type { OfficeSession } from '../session'
import { ConflictHost } from '../shell/ConflictHost'
import { EditorShell } from '../shell/EditorShell'
import type { ModeId } from '../shell/types'
import { useEditorChrome } from '../shell/useEditorChrome'
import { handleKey } from './edit/keys'
import * as actions from './engine/actions'
import { storeFor } from './storeFor'
import { slideHandlers } from './handlers'
import { SLIDES_MENUS } from './menus'
import type { SlidesChange, SlidesModel } from './model'
import { slidesToolbar } from './toolbar'
import { BackgroundDialog } from './ui/BackgroundDialog'
import { Canvas } from './ui/Canvas'
import { Filmstrip } from './ui/Filmstrip'
import { PrintDeck } from './ui/PrintDeck'
import { SlideSorter } from './ui/SlideSorter'
import { insertTableOf } from './engine/tableActions'
import { GridPicker } from '@/ui/kit'
import { ImageInsert } from './ImageInsert'
import { LinkDialog } from './ui/LinkDialog'
import { NotesPane } from './ui/NotesPane'
import { PhoneView } from './ui/PhoneView'
import { PresentMode } from './ui/PresentMode'
import { useSlides } from './ui/useSlides'
import { slideToggles } from './toggles'

type Props = { session: OfficeSession<SlidesModel, SlidesChange> }
type Dialog = 'image' | 'background' | 'link' | null

export default function SlidesEditor({ session }: Props) {
  const initial = use(session.model())
  return <Workspace session={session} initial={initial} />
}

function Workspace({ session, initial }: Props & { initial: SlidesModel }) {
  const t = useT()
  const phone = useIsPhone()
  const [chrome, setChrome] = useState<{ mode: ModeId; zoom: number; dialog: Dialog }>({ mode: 'edit', zoom: 1, dialog: null })
  const { mode, zoom, dialog } = chrome
  const setMode = (next: ModeId) => setChrome((previous) => ({ ...previous, mode: next }))
  const setZoom = (next: number) => setChrome((previous) => ({ ...previous, zoom: next }))
  const setDialog = (next: Dialog) => setChrome((previous) => ({ ...previous, dialog: next }))
  const store = storeFor(session, initial)
  const state = useSlides(store, (current) => current)
  const status = useSaveStatus(session.controller)
  useLeaveFlush(session.controller)
  const writable = state.writable && mode === 'edit' && !phone
  const labels = { textBox: t('slides.label.textBox'), rect: t('slides.shape.rect'), roundRect: t('slides.shape.roundRect'), ellipse: t('slides.shape.ellipse'), line: t('slides.shape.line'), arrow: t('slides.shape.arrow') }
  const handlers: CommandHandlers = {
    ...slideHandlers(store, { link: () => setDialog('link'), pickImage: () => setDialog('image'), background: () => setDialog('background'), present: (from) => store.set({ present: true, presentIndex: from }) }, labels),
    zoomIn: () => setZoom(Math.min(2, Math.round((zoom + 0.25) * 100) / 100)),
    zoomOut: () => setZoom(Math.max(0.5, Math.round((zoom - 0.25) * 100) / 100)),
  }
  const { commands, context } = useEditorChrome(SLIDES_COMMANDS, session.actions, writable ? handlers : readOnly(handlers), { active: slideToggles(state) })
  const toolbar = slidesToolbar(context, store, state, { zoom, onZoom: setZoom })
  return (
    <EditorShell file={session.file} user={session.user} mark={PresentationIcon} markLabel={t('office.header.back')} homeHref="/files"
      menus={SLIDES_MENUS} commands={commands} custom={{ tableGrid: (close) => <GridPicker columns={8} rows={6} caption={(rows, columns) => t('office.table.size', { rows, cols: columns })} onPick={(rows, columns) => { close(); insertTableOf(store, rows, columns, t('slides.table.label')) }} /> }} toolbar={toolbar} status={status} readOnly={!writable} showHistory={false}
      mode={mode} onModeChange={(next) => { actions.commitEditing(store); setMode(next) }}
      onRename={session.actions.rename} onToggleStar={session.actions.toggleStar} onMove={session.actions.move}
      onShare={session.actions.share} onHistory={session.actions.showHistory}>
      {phone ? <PhoneView model={state.model} mediaUrl={session.mediaUrl} /> : (
        <div className="flex min-h-0 flex-1 print:hidden" onKeyDown={(event) => handleKey(store, event)} role="presentation">
          {state.sorter ? <SlideSorter store={store} mediaUrl={session.mediaUrl} /> : (
            <>
              <Filmstrip store={store} mediaUrl={session.mediaUrl} />
              <div className="flex min-w-0 flex-1 flex-col">
                <Canvas store={store} mediaUrl={session.mediaUrl} zoom={zoom} />
                <NotesPane store={store} />
              </div>
            </>
          )}
        </div>
      )}
      <PrintDeck model={state.model} mediaUrl={session.mediaUrl} />
      {state.present ? <PresentMode model={state.model} start={state.presentIndex} mediaUrl={session.mediaUrl} onClose={() => store.set({ present: false })} /> : null}
      {dialog === 'image' ? <ImageInsert onClose={() => setDialog(null)} onPick={(image) => { setDialog(null); actions.addImageOf(store, image.src, image.alt, image.width, image.height) }} /> : null}
      {dialog === 'link' ? <LinkDialog onClose={() => setDialog(null)} onPick={(href) => actions.formatLink(store, href)} /> : null}
      {dialog === 'background' ? <BackgroundDialog value={null} onClose={() => setDialog(null)} onPick={(color) => actions.changeBackground(store, color)} /> : null}
      <ConflictHost key={status.kind} status={status} name={session.file.name} saveCopy={(name) => session.actions.saveCopy(name, initial)} reload={session.actions.reload} />
    </EditorShell>
  )
}

function readOnly(handlers: CommandHandlers): CommandHandlers {
  const keep = ['present', 'presentCurrent', 'copy', 'selectAll', 'zoomIn', 'zoomOut', 'snapGrid', 'viewSorter']
  return Object.fromEntries(Object.entries(handlers).filter(([id]) => keep.includes(id)))
}
