import { useState, useSyncExternalStore } from 'react'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Checkbox } from '@/ui/Fields'
import { InlineInput, ToolbarButton } from '@/ui/kit'
import { notify } from '@/ui/hooks/snackbar'
import { OfficeIcon, type OfficeIconName } from '../icons/OfficeIcon'
import type { DocsEngine } from './engine/DocsEngine'
import type { FindMode } from './uiState'

type Props = { engine: DocsEngine; mode: Exclude<FindMode, null>; onMode: (mode: FindMode) => void }

function Tool({ icon, label, onPress }: { icon: OfficeIconName; label: string; onPress: () => void }) {
  return <ToolbarButton icon={<OfficeIcon name={icon} size={18} />} label={label} onClick={onPress} />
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
  const replaceAll = () => {
    const n = engine.replaceAll(replacement)
    notify(t.plural('office.find.replaced', n, { n }))
  }
  return (
    <div role="search" className="absolute top-3 right-7 z-3 grid w-96 gap-1 rounded-lg border border-border bg-popover p-2 shadow-md">
      <div className="flex min-w-0 items-center gap-1">
        <Tool icon={mode === 'replace' ? 'chevron_left' : 'chevron_right'} label={t('office.find.toggleReplace')} onPress={() => onMode(mode === 'replace' ? 'find' : 'replace')} />
        <div className="min-w-0 flex-1">
          <InlineInput
            autoFocus
            value={find.query}
            placeholder={t('office.find.find')}
            label={t('office.find.find')}
            width="100%"
            onChange={(event) => engine.setFind(event.target.value, find.matchCase, find.wholeWord)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') engine.stepFind(event.shiftKey ? -1 : 1)
              if (event.key === 'Escape') close()
            }}
          />
        </div>
        <span aria-live="polite" className="min-w-16 text-center text-sm text-muted-foreground">
          {find.query.length === 0 ? '' : total === 0 ? t('office.find.none') : t('office.find.counter', { current: find.current + 1, total })}
        </span>
        <Tool icon="keyboard_arrow_up" label={t('office.find.previous')} onPress={() => engine.stepFind(-1)} />
        <Tool icon="arrow_drop_down" label={t('office.find.next')} onPress={() => engine.stepFind(1)} />
        <Tool icon="close" label={t('office.find.close')} onPress={close} />
      </div>
      {mode === 'replace' ? (
        <div className="flex min-w-0 items-center gap-1 pl-9">
          <div className="min-w-0 flex-1">
            <InlineInput value={replacement} placeholder={t('office.find.replaceWith')} label={t('office.find.replaceWith')} width="100%" onChange={(event) => setReplacement(event.target.value)} onKeyDown={(event) => (event.key === 'Escape' ? close() : undefined)} />
          </div>
          <Button compact disabled={total === 0} onClick={() => engine.replaceCurrent(replacement)}>
            {t('office.find.replaceOne')}
          </Button>
          <Button compact disabled={total === 0} onClick={replaceAll}>
            {t('office.find.replaceAll')}
          </Button>
        </div>
      ) : null}
      <div className="flex items-center gap-4 pl-9">
        <Checkbox checked={find.matchCase} label={t('office.find.matchCase')} onChange={(event) => engine.setFind(find.query, event.target.checked, find.wholeWord)} />
        <Checkbox checked={find.wholeWord} label={t('office.find.wholeWord')} onChange={(event) => engine.setFind(find.query, find.matchCase, event.target.checked)} />
      </div>
    </div>
  )
}
