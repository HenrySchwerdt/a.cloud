import { useT } from '@/i18n'
import { cn } from '@/ui/shadcn/utils'
import { Checkbox } from '@/ui/Fields'
import type { IamActionView } from '@/types/api'
import { actionLabel } from './ruleText'
import { actionSummary } from './catalogueText'

type Props = { actions: readonly IamActionView[]; value: readonly string[]; error?: string | null; onChange: (value: string[]) => void }

export function RuleActions({ actions, value, error, onChange }: Props) {
  const t = useT()
  const toggle = (id: string, on: boolean) => onChange(on ? [...value, id] : value.filter((item) => item !== id))
  return (
    <fieldset className={cn('grid gap-0.5 rounded-md border p-2', error ? 'border-destructive' : 'border-input')}>
      <legend className="px-1 text-xs text-muted-foreground">{t('admin.permissions.editor.actionsHint')}</legend>
      {actions.map((action) => (
        <div key={action.id} className="flex min-h-row items-center gap-2">
          <Checkbox label={actionLabel(t, action.id)} checked={value.includes(action.id)} onChange={(event) => toggle(action.id, event.target.checked)} />
          <span className="min-w-0 truncate text-sm text-muted-foreground">{actionSummary(t, action.id, action.summary)}</span>
        </div>
      ))}
      {error ? (
        <p role="alert" className="px-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
