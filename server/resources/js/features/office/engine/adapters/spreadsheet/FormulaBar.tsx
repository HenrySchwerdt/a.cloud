import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useT } from '@/i18n'
import { Input } from '@/ui/shadcn/input'
import type { AdapterContext } from '@/ui/editor/adapter'
import { runCommand } from '@/ui/editor/model/run'
import type { GridView } from './types'

export function FormulaBar({ session, readOnly }: AdapterContext) {
  const t = useT()
  const version = useSyncExternalStore(session.subscribe, session.getVersion, session.getVersion)
  const view = useMemo(() => session.window<GridView>({ rows: 1, cols: 1 }), [session, version])
  const [reference, setReference] = useState(view.active)
  const [formula, setFormula] = useState(view.formula)
  useEffect(() => {
    setReference(view.active)
    setFormula(view.formula)
  }, [view.active, view.formula, view.revision])
  return (
    <div data-testid="formula-bar" className="flex h-dense items-center gap-2 border-b border-border bg-background px-3">
      <Input
        aria-label={t('office.grid.reference')}
        data-testid="name-box"
        className="h-6 w-24 px-2 text-sm"
        value={reference}
        onChange={(event) => setReference(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && reference.trim()) runCommand(session, 'edit.goTo', { reference: reference.trim() })
          if (event.key === 'Escape') setReference(view.active)
        }}
      />
      <span aria-hidden className="text-sm text-muted-foreground italic">fx</span>
      <Input
        aria-label={t('office.grid.formula')}
        data-testid="formula-input"
        className="h-6 min-w-0 flex-1 px-2 text-sm"
        value={formula}
        readOnly={readOnly}
        onChange={(event) => setFormula(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !readOnly) runCommand(session, 'cell.set', { cell: view.active, input: formula })
          if (event.key === 'Escape') setFormula(view.formula)
        }}
      />
    </div>
  )
}
