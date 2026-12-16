import { useState, useSyncExternalStore } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Gallery, Surface, ToolbarButton } from '@/ui/kit'
import type { BoundCommand } from '../commands/types'
import type { DocsEngine } from './engine/DocsEngine'
import { ListSample } from './lists/ListSample'
import { BULLET_PRESETS, NUMBER_PRESETS, restartNumbering, setListPreset } from './lists/presets'
import { OfficeIcon, useRovingProps } from './sharedShell'

type Props = { engine: DocsEngine; commands: ReadonlyMap<string, BoundCommand>; kind: 'bullets' | 'numbering' }

export function ListPicker({ engine, commands, kind }: Props) {
  const t = useT()
  const roving = useRovingProps(kind)
  const toolbar = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const command = commands.get(kind)
  if (!command?.visible) return null
  const presets = kind === 'bullets' ? BULLET_PRESETS : NUMBER_PRESETS
  const active = toolbar.list === (kind === 'bullets' ? 'bullet' : 'ordered')
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center' }}>
      <ToolbarButton {...roving} icon={<OfficeIcon name={command.icon ?? 'format_list_bulleted'} size={20} />} label={t(command.label)} pressed={active} onClick={command.run} />
      <ToolbarButton icon={<OfficeIcon name="arrow_drop_down" size={20} />} label={t('office.list.formats')} width={20} tabIndex={-1} onClick={(event) => setAnchor(event.currentTarget)} />
      <Surface open={anchor !== null} anchor={anchor} onClose={() => setAnchor(null)} label={t('office.list.formats')} restoreFocus={false}>
        <Box sx={{ display: 'grid', gap: 1 }}>
          <Gallery
            columns={3}
            items={presets.map((preset) => ({ id: preset.id, label: preset.text.replace('%1', '1'), preview: <ListSample preset={preset} /> }))}
            onPick={(id) => {
              const preset = presets.find((candidate) => candidate.id === id)
              setAnchor(null)
              if (preset) engine.exec(setListPreset(preset))
            }}
          />
          {kind === 'numbering' ? (
            <Button
              variant="text"
              compact
              onClick={() => {
                setAnchor(null)
                engine.exec(restartNumbering)
              }}
            >
              {t('office.list.restart')}
            </Button>
          ) : null}
        </Box>
      </Surface>
    </Box>
  )
}
