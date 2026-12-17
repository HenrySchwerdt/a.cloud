import { useT } from '@/i18n'
import { SelectField } from '@/ui/Fields'
import type { Person } from '@/types/api'
import { actionLabel, appLabel } from './ruleText'
import { keyOf, resourcesFor, type Data } from './model'
import { actionSummary } from './catalogueText'

type Pick = { label: string; value: string; onChange: (value: string) => void }

export function PersonPick({ people, label, value, onChange }: Pick & { people: readonly Person[] }) {
  const t = useT()
  return (
    <SelectField label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{t('admin.permissions.pick.choosePerson')}</option>
      {people.map((person) => (
        <option key={person.id} value={String(person.id)}>
          {person.displayName} ({person.username})
        </option>
      ))}
    </SelectField>
  )
}

export function ActionPick({ data, label, value, onChange }: Pick & { data: Data }) {
  const t = useT()
  const chosen = data.catalogue.actions.find((action) => action.id === value)
  return (
    <div className="grid min-w-90 gap-1">
      <SelectField label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{t('admin.permissions.pick.chooseAction')}</option>
        {data.catalogue.actions.map((action) => (
          <option key={action.id} value={action.id}>
            {appLabel(t, action.app)}: {actionLabel(t, action.id)}
          </option>
        ))}
      </SelectField>
      {chosen ? <p className="text-sm text-muted-foreground">{actionSummary(t, chosen.id, chosen.summary)}</p> : null}
    </div>
  )
}

export function ResourcePick({ data, action, label, value, onChange }: Pick & { data: Data; action: string }) {
  const app = data.catalogue.actions.find((entry) => entry.id === action)?.app ?? 'site'
  return (
    <SelectField label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {resourcesFor(data, app).map((resource) => (
        <option key={keyOf(resource)} value={keyOf(resource)}>
          {resource.label}
        </option>
      ))}
    </SelectField>
  )
}

export function firstResource(data: Data, action: string): string {
  const app = data.catalogue.actions.find((entry) => entry.id === action)?.app ?? 'site'
  const first = resourcesFor(data, app)[0]
  return first ? keyOf(first) : ''
}
