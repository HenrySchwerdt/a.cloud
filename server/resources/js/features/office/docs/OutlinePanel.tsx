import { useSyncExternalStore } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { TextSelection } from 'prosemirror-state'
import { useT } from '@/i18n'
import { OfficeIcon } from '../icons/OfficeIcon'
import type { DocsEngine } from './engine/DocsEngine'

type Props = { engine: DocsEngine; onClose: () => void }

export function OutlinePanel({ engine, onClose }: Props) {
  const t = useT()
  const entries = useSyncExternalStore(engine.subscribe, engine.getOutline, engine.getOutline)
  const go = (pos: number) => {
    const state = engine.getState()
    const view = engine.getView()
    if (!view) return
    view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(pos + 1))).scrollIntoView())
    view.focus()
  }
  return (
    <Box component="nav" aria-label={t('office.outline.title')} sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 260, zIndex: 3, bgcolor: 'background.paper', borderRight: '1px solid', borderColor: 'outlineVariant', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, height: 48 }}>
        <Typography variant="subtitle1">{t('office.outline.title')}</Typography>
        <IconButton size="small" aria-label={t('office.outline.close')} onClick={onClose} sx={{ width: 32, height: 32 }}>
          <OfficeIcon name="close" size={20} />
        </IconButton>
      </Box>
      <Box sx={{ flex: 1, overflow: 'auto', px: 1, pb: 2 }}>
        {entries.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 1 }}>
            {t('office.outline.empty')}
          </Typography>
        ) : (
          entries.map((entry) => (
            <ButtonBase
              key={entry.pos}
              onClick={() => go(entry.pos)}
              sx={{ display: 'block', width: '100%', textAlign: 'left', borderRadius: '6px', py: 0.5, pl: `${8 + (entry.level - 1) * 14}px`, pr: 1, fontSize: entry.level === 1 ? 14 : 13, fontWeight: entry.level === 1 ? 500 : 400, color: entry.level === 1 ? 'text.primary' : 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', '&:hover': { bgcolor: 'action.hover' } }}
            >
              {entry.text}
            </ButtonBase>
          ))
        )}
      </Box>
    </Box>
  )
}
