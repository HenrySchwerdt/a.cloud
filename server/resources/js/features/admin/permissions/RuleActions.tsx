import { useT } from '@/i18n'
import { Checkbox } from '@/ui/Fields'
import type { IamActionView } from '@/types/api'

type Props = { actions: readonly IamActionView[]; value: readonly string[]; onChange: (value: string[]) => void; disabled: boolean }

export function RuleActions({ actions, value, onChange, disabled }: Props) {
  const t = useT()
  const toggle = (id: string, on: boolean) => onChange(on ? [...value, id] : value.filter((item) => item !== id))
  return (
    <fieldset className="grid gap-0.5 rounded-md border border-input p-2">
      <legend className="px-1 text-xs text-muted-foreground">{t('admin.permissions.editor.actionsHint')}</legend>
      {actions.map((action) => (
        <div key={action.id} className="flex min-h-row items-center gap-2">
          <Checkbox label={action.summary} checked={value.includes(action.id)} disabled={disabled} onChange={(event) => toggle(action.id, event.target.checked)} />
          <span className="ml-auto shrink-0 font-mono text-xs text-subtle">{action.id}</span>
        </div>
      ))}
    </fieldset>
  )
}
