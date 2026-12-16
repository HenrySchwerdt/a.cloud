import { useState, useSyncExternalStore } from 'react'
import { useT, type MessageKey } from '@/i18n'
import { InlineInput, RowButton, Surface, ToolbarButton } from '@/ui/kit'
import { ensureAll, ensureFamily, fontCatalogue } from '../fonts/loadFonts'
import { setTextStyle } from './commands/textStyle'
import type { DocsEngine } from './engine/DocsEngine'
import { fontStack } from './schema/fonts'
import { OfficeIcon, useRovingProps } from './sharedShell'

const GROUPS = ['standard', 'sans', 'serif', 'mono', 'handwriting']

const GROUP_LABELS: Record<string, MessageKey> = {
  standard: 'office.font.standard',
  sans: 'office.font.sans',
  serif: 'office.font.serif',
  mono: 'office.font.mono',
  handwriting: 'office.font.handwriting',
}

type Props = { engine: DocsEngine; width: number }

function Heading({ children }: { children: string }) {
  return <div className="px-3 pt-2 pb-1 text-xs text-muted-foreground">{children}</div>
}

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
  const groups = GROUPS.map((group) => ({ group, entries: catalogue.filter((entry) => entry.group === group && matches(entry.name)) })).filter((section) => section.entries.length > 0)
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
    <RowButton key={key} role="option" aria-selected={name === toolbar.fontFamily} onClick={() => choose(name)} className="gap-2 px-3 text-md" style={{ fontFamily: fontStack(name) }}>
      <span className="flex w-5 flex-none">{name === toolbar.fontFamily ? <OfficeIcon name="check" size={16} /> : null}</span>
      {name}
    </RowButton>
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
        <div className="flex max-h-96 w-64 flex-col">
          <div className="p-2">
            <InlineInput autoFocus width="100%" label={t('office.font.search')} placeholder={t('office.font.search')} value={query} onChange={(event) => setQuery(event.target.value)} startIcon={<OfficeIcon name="search" size={16} />} />
          </div>
          <div role="listbox" aria-label={t('office.cmd.font')} className="overflow-auto pb-2">
            {recent.length > 0 ? (
              <>
                <Heading>{t('office.font.recent')}</Heading>
                {recent.map((name) => row(name, `r-${name}`))}
              </>
            ) : null}
            {groups.map((section) => (
              <div key={section.group}>
                <Heading>{t(GROUP_LABELS[section.group] ?? 'office.font.standard')}</Heading>
                {section.entries.map((entry) => row(entry.name, entry.name))}
              </div>
            ))}
            {groups.length === 0 && recent.length === 0 ? <p className="px-4 py-2 text-sm text-muted-foreground">{t('office.font.none')}</p> : null}
          </div>
        </div>
      </Surface>
    </>
  )
}
