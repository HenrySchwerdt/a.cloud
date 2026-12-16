import { Button } from '@/ui/Button'
import { Checkbox } from '@/ui/Fields'
import { InlineInput, ToolbarButton } from '@/ui/kit'
import { useState, useSyncExternalStore } from 'react'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { notify } from '@/ui/hooks/snackbar'
import { OfficeIcon, type OfficeIconName } from '../icons/OfficeIcon'
import type { DocsEngine } from './engine/DocsEngine'
import type { FindMode } from './uiState'

type Props = { engine: DocsEngine; mode: Exclude<FindMode, null>; onMode: (mode: FindMode) => void }

function Tool({ icon, label, onPress }: { icon: OfficeIconName; label: string; onPress: () => void }) {
  return (
    <ToolbarButton icon={<OfficeIcon name={icon} size={20} />} label={label} onClick={onPress} />
  )
}

export function FindBar({ engine, mode, onMode }: Props) {
  const t = useT()
  const find = useSyncExternalStore(engine.subscribe, engine.getFind, engine.getFind)
  const [replacement, setReplacement] = useState('')
  const total = find.matches.length
  const close = () => {
    engine.clearFind()
    onMode(null)
    engine.getView()?.focus()
  }
  return (
    <Paper elevation={3} role="search" sx={{ position: 'absolute', top: 12, right: 28, zIndex: 3, width: 380, p: 1, borderRadius: '8px', display: 'grid', gap: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
        <Tool icon={mode === 'replace' ? 'chevron_left' : 'chevron_right'} label={t('office.find.toggleReplace')} onPress={() => onMode(mode === 'replace' ? 'find' : 'replace')} />
        <InlineInput autoFocus value={find.query} placeholder={t('office.find.find')} label={t('office.find.find')} variant="outlined" width="100%" height={32}
          onChange={(event) => engine.setFind(event.target.value, find.matchCase)}
          onKeyDown={(event) => { if (event.key === 'Enter') engine.stepFind(event.shiftKey ? -1 : 1); if (event.key === 'Escape') close() }} />
        <Typography variant="body2" color="text.secondary" aria-live="polite" sx={{ minWidth: 64, textAlign: 'center' }}>
          {find.query.length === 0 ? '' : total === 0 ? t('office.find.none') : t('office.find.counter', { current: find.current + 1, total })}
        </Typography>
        <Tool icon="keyboard_arrow_up" label={t('office.find.previous')} onPress={() => engine.stepFind(-1)} />
        <Tool icon="arrow_drop_down" label={t('office.find.next')} onPress={() => engine.stepFind(1)} />
        <Tool icon="close" label={t('office.find.close')} onPress={close} />
      </Box>
      {mode === 'replace' ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: '36px' }}>
          <InlineInput value={replacement} placeholder={t('office.find.replaceWith')} label={t('office.find.replaceWith')} variant="outlined" width="100%" height={32}
            onChange={(event) => setReplacement(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') close() }} />
          <Button compact disabled={total === 0} onClick={() => engine.replaceCurrent(replacement)}>
            {t('office.find.replaceOne')}
          </Button>
          <Button
            compact
            disabled={total === 0}
            onClick={() => {
              const n = engine.replaceAll(replacement)
              notify(t.plural('office.find.replaced', n, { n }))
            }}

          >
            {t('office.find.replaceAll')}
          </Button>
        </Box>
      ) : null}
      <Box sx={{ display: 'flex', alignItems: 'center', pl: '36px' }}>
        <Checkbox checked={find.matchCase} label={t('office.find.matchCase')} onChange={(event) => engine.setFind(find.query, event.target.checked)} />
      </Box>
    </Paper>
  )
}
