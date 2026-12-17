import { useSyncExternalStore } from 'react'
import { useT } from '@/i18n'
import { Input } from '@/ui/shadcn/input'
import type { AdapterContext } from '@/ui/editor/adapter'
import { runCommand } from '@/ui/editor/model/run'
import { EMPTY_GRID } from './empty'
import type { GridView } from './types'

export function FormulaBar(props: AdapterContext) {
  const tick = useSyncExternalStore(props.session.subscribe, props.session.getTick, props.session.getTick)
  const view = props.session.window<GridView>({ rows: 1, cols: 1 }, tick) ?? EMPTY_GRID
  return <Fields key={`${view.active}:${view.revision}:${view.formula}`} {...props} view={view} />
}

function Fields({ session, readOnly, view }: AdapterContext & { view: GridView }) {
  const t = useT()
  return (
    <div data-testid="formula-bar" className="flex h-dense items-center gap-2 border-b border-border bg-background px-3">
      <Input
        aria-label={t('office.grid.reference')}
        data-testid="name-box"
        className="h-6 w-24 px-2 text-sm"
        defaultValue={view.active}
        onKeyDown={(event) => {
          const typed = event.currentTarget.value.trim()
          if (event.key === 'Enter' && typed) runCommand(session, 'edit.goTo', { reference: typed })
          if (event.key === 'Escape') event.currentTarget.value = view.active
        }}
      />
      <span aria-hidden className="text-sm text-muted-foreground italic">fx</span>
      <Input
        aria-label={t('office.grid.formula')}
        data-testid="formula-input"
        className="h-6 min-w-0 flex-1 px-2 text-sm"
        defaultValue={view.formula}
        readOnly={readOnly}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !readOnly) runCommand(session, 'cell.set', { cell: view.active, input: event.currentTarget.value })
          if (event.key === 'Escape') event.currentTarget.value = view.formula
        }}
      />
    </div>
  )
}
