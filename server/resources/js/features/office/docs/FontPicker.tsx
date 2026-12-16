import { useState, useSyncExternalStore } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT, type MessageKey } from '@/i18n'
import { InlineInput, Pressable, Surface, ToolbarButton } from '@/ui/kit'
import { ensureAll, ensureFamily, fontCatalogue } from '../fonts/loadFonts'
import { setTextStyle } from './commands/textStyle'
import type { DocsEngine } from './engine/DocsEngine'
import { fontStack } from './schema/fonts'
import { OfficeIcon, useRovingProps } from './sharedShell'

const GROUP_LABELS: Record<string, MessageKey> = {
  standard: 'office.font.standard',
  sans: 'office.font.sans',
  serif: 'office.font.serif',
  mono: 'office.font.mono',
  handwriting: 'office.font.handwriting',
}

type Props = { engine: DocsEngine; width: number }

export function FontPicker({ engine, width }: Props) {
  const t = useT()
  const roving = useRovingProps('font')
  const toolbar = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [query, setQuery] = useState('')
  const open = anchor !== null
  const catalogue = fontCatalogue()
  const matches = (name: string) => name.toLowerCase().includes(query.trim().toLowerCase())
  const recent = open ? engine.usedFonts().filter(matches) : []
  const groups = ['standard', 'sans', 'serif', 'mono', 'handwriting'].map((group) => ({ group, entries: catalogue.filter((entry) => entry.group === group && matches(entry.name)) })).filter((section) => section.entries.length > 0)
  const close = () => {
    setAnchor(null)
    setQuery('')
  }
  const choose = (name: string) => {
    close()
    ensureFamily(name)
    engine.exec(setTextStyle({ fontFamily: name }))
  }
  const row = (name: string, key: string) => (
    <Pressable key={key} onClick={() => choose(name)} sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', gap: 1, px: 1.5, height: 32, fontSize: 15, fontFamily: fontStack(name), '&:hover': { bgcolor: 'action.hover' } }}>
      <Box sx={{ width: 20, display: 'flex' }}>{name === toolbar.fontFamily ? <OfficeIcon name="check" size={18} /> : null}</Box>
      {name}
    </Pressable>
  )
  return (
    <>
      <ToolbarButton
        {...roving}
        label={t('office.cmd.font')}
        text={toolbar.fontFamily}
        menu
        width={width}
        onClick={(event) => {
          ensureAll()
          setAnchor(event.currentTarget)
        }}
      />
      <Surface open={open} anchor={anchor} onClose={close} label={t('office.cmd.font')} padding={0} restoreFocus={false}>
        <Box sx={{ width: 260, maxHeight: 440, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ p: 1 }}>
            <InlineInput autoFocus width="100%" height={36} label={t('office.font.search')} placeholder={t('office.font.search')} value={query} onChange={(event) => setQuery(event.target.value)} startIcon={<OfficeIcon name="search" size={18} />} />
          </Box>
          <Box role="listbox" sx={{ overflow: 'auto', pb: 1 }}>
            {recent.length > 0 ? (
              <>
                <Typography variant="caption" color="text.secondary" sx={{ px: 1.5, display: 'block', pt: 0.5 }}>
                  {t('office.font.recent')}
                </Typography>
                {recent.map((name) => row(name, `r-${name}`))}
              </>
            ) : null}
            {groups.map((section) => (
              <Box key={section.group}>
                <Typography variant="caption" color="text.secondary" sx={{ px: 1.5, display: 'block', pt: 1 }}>
                  {t(GROUP_LABELS[section.group] ?? 'office.font.standard')}
                </Typography>
                {section.entries.map((entry) => row(entry.name, entry.name))}
              </Box>
            ))}
            {groups.length === 0 && recent.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1 }}>
                {t('office.font.none')}
              </Typography>
            ) : null}
          </Box>
        </Box>
      </Surface>
    </>
  )
}
