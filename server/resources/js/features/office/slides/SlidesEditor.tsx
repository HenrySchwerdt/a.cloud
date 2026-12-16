import { useState } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import InputBase from '@mui/material/InputBase'
import { useT } from '@/i18n'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import slidesMark from '@/apps/marks/slides.svg'
import type { CommandHandlers } from '../commands/types'
import { SLIDES_COMMANDS } from '../commands/definitions'
import { pending } from '../commands/placeholders'
import { EditorShell } from '../shell/EditorShell'
import { ConflictHost } from '../shell/ConflictHost'
import { useEditorChrome } from '../shell/useEditorChrome'
import type { ModeId } from '../shell/types'
import { useSaveStatus } from '../port/useSaveController'
import type { OfficeSession } from '../session'
import type { SlidesChange, SlidesModel } from './model'
import { Filmstrip } from './Filmstrip'
import { SLIDES_MENUS } from './menus'
import { PresentSplit } from './PresentSplit'
import { SlideCanvas } from './SlideCanvas'
import { slidesToolbar } from './toolbar'



export default function SlidesEditor({ session }: { session: OfficeSession<SlidesModel, SlidesChange> }) {
  const t = useT()
  const phone = useIsPhone()
  const [mode, setMode] = useState<ModeId>('edit')
  const [view, setView] = useState<{ zoom: number | null; filmstrip: boolean; active: number }>({ zoom: null, filmstrip: true, active: 0 })
  const status = useSaveStatus(session.controller)
  const handlers: CommandHandlers = {
    ...pending('slideNew', 'undo', 'redo', 'print', 'paintFormat', 'select', 'textbox', 'shape', 'line', 'comment', 'slideBackground', 'slideLayout', 'slideTheme', 'slideTransition'),
    filmstrip: () => setView({ ...view, filmstrip: !view.filmstrip }),
    zoomFit: () => setView({ ...view, zoom: null }),
    zoomIn: () => setView({ ...view, zoom: Math.min(2, (view.zoom ?? 1) + 0.1) }),
    zoomOut: () => setView({ ...view, zoom: Math.max(0.25, (view.zoom ?? 1) - 0.1) }),
  }
  const { commands, context } = useEditorChrome(SLIDES_COMMANDS, session.actions, handlers, { active: new Set(view.filmstrip ? ['filmstrip', 'select'] : ['select']) })
  const toolbar = slidesToolbar(context, { zoom: view.zoom, onZoom: (zoom) => setView({ ...view, zoom }) })
  return (
    <EditorShell
      file={session.file}
      user={session.user}
      mark={slidesMark}
      markLabel={t('office.header.back')}
      homeHref="/files"
      menus={SLIDES_MENUS}
      commands={commands}
      toolbar={toolbar}
      status={status}
      readOnly={session.readOnly || mode === 'view'}
      showHistory={false}
      headerExtra={<PresentSplit onPresent={() => undefined} />}
      mode={mode}
      onModeChange={setMode}
      onRename={session.actions.rename}
      onToggleStar={session.actions.toggleStar}
      onMove={session.actions.move}
      onShare={session.actions.share}
      onCopyLink={session.actions.copyLink}
      onHistory={session.actions.showHistory}
      onComments={() => undefined}
    >
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
        {view.filmstrip && !phone ? <Filmstrip count={1} active={view.active} onSelect={(active) => setView({ ...view, active })} onCollapse={() => setView({ ...view, filmstrip: false })} /> : null}
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', pr: 2 }}>
          <SlideCanvas zoom={view.zoom} />
          <Box sx={{ flex: 'none', height: 72, mb: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
            <ButtonBase aria-label={t('office.slides.notesLabel')} sx={{ alignSelf: 'center', width: 36, height: 12, '&::after': { content: '""', width: 36, height: 2, bgcolor: 'outline', borderRadius: 1 } }} />
            <InputBase
              multiline
              placeholder={t('office.slides.notes')}
              slotProps={{ input: { 'aria-label': t('office.slides.notesLabel') } }}
              sx={{ flex: 1, alignItems: 'flex-start', px: 2, py: 1.25, borderRadius: '8px', bgcolor: 'surfaceContainer', fontSize: 14, '& textarea::placeholder': { color: 'text.primary', opacity: 1 } }}
            />
          </Box>
        </Box>
      </Box>
      <ConflictHost key={status.kind} status={status} name={session.file.name} saveCopy={(name) => session.actions.saveCopy(name, null)} reload={session.actions.reload} />
    </EditorShell>
  )
}
