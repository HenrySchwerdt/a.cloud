import { useT } from '@/i18n'
import { SelectField } from '@/ui/Fields'
import { keyOf, resourcesFor, type Data, type Draft } from './model'
import { appLabel } from './ruleText'

type Props = { data: Data; draft: Draft; roles: readonly string[]; errors: { scope: string | null; condition: string | null }; set: (patch: Partial<Draft>) => void }

function Problem({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="text-xs text-destructive">
      {text}
    </p>
  ) : null
}

export function WhoFields({ data, draft, error, set }: Pick<Props, 'data' | 'draft' | 'set'> & { error: string | null }) {
  const t = useT()
  const who = draft.who.split(':')[0] ?? 'everyone'
  return (
    <>
      <SelectField label={t('admin.permissions.editor.who')} value={who} onChange={(event) => set({ who: event.target.value === 'everyone' ? 'everyone' : `${event.target.value}:` })}>
        <option value="everyone">{t('admin.permissions.everyone')}</option>
        <option value="user">{t('admin.permissions.editor.whoPerson')}</option>
        <option value="group">{t('admin.permissions.editor.whoGroup')}</option>
      </SelectField>
      {who === 'everyone' ? null : (
        <SelectField label={t(who === 'user' ? 'admin.permissions.editor.whoPerson' : 'admin.permissions.editor.whoGroup')} value={draft.who} onChange={(event) => set({ who: event.target.value })}>
          <option value={`${who}:`}>{t('admin.permissions.editor.choose')}</option>
          {who === 'user'
            ? data.people.map((person) => (
                <option key={person.id} value={`user:${person.id}`}>
                  {person.displayName}
                </option>
              ))
            : data.groups.map((group) => (
                <option key={group.id} value={`group:${group.id}`}>
                  {group.name}
                </option>
              ))}
        </SelectField>
      )}
      <Problem text={error} />
    </>
  )
}

export function WhereFields({ data, draft, roles, errors, set }: Props) {
  const t = useT()
  const below = draft.effect === 'deny' && draft.condition === 'role_below'
  return (
    <>
      <SelectField label={t('admin.permissions.editor.scope')} value={draft.scope} onChange={(event) => set({ scope: event.target.value })}>
        <option value="all">{t('admin.permissions.everywhere', { app: appLabel(t, draft.app) })}</option>
        {resourcesFor(data, draft.app)
          .filter((resource) => resource.kind !== 'system')
          .map((resource) => (
            <option key={keyOf(resource)} value={keyOf(resource)}>
              {resource.label}
            </option>
          ))}
      </SelectField>
      <Problem text={errors.scope} />
      {draft.effect === 'deny' && roles.length > 0 ? (
        <SelectField
          label={t('admin.permissions.editor.condition')}
          value={draft.condition}
          onChange={(event) => (event.target.value === 'role_below' ? set({ condition: 'role_below', role: roles[roles.length - 1] ?? '' }) : set({ condition: 'always', role: '' }))}
        >
          <option value="always">{t('admin.permissions.editor.always')}</option>
          <option value="role_below">{t('admin.permissions.editor.roleBelow')}</option>
        </SelectField>
      ) : (
        <p className="self-end pb-2 text-sm text-muted-foreground">{t('admin.permissions.editor.denyOnly')}</p>
      )}
      <Problem text={errors.condition} />
      {below ? (
        <SelectField label={t('admin.permissions.editor.role')} value={draft.role} onChange={(event) => set({ role: event.target.value })}>
          {roles.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </SelectField>
      ) : null}
    </>
  )
}
