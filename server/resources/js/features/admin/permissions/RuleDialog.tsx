import { useState, type FormEvent } from 'react'
import { router } from '@inertiajs/react'
import { httpApi } from '@/http/client'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Callout } from '@/ui/Callout'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { SelectField, Switch, TextField } from '@/ui/Fields'
import { Segmented } from '@/ui/Segmented'
import { notify } from '@/ui/hooks/snackbar'
import type { IamRuleView } from '@/types/api'
import { draftOf, keyOf, newDraft, requestOf, resourcesFor, rolesOf, type Data, type Draft } from './model'
import { RuleActions } from './RuleActions'
import { appLabel, sentence } from './ruleText'

type Props = { data: Data; rule: IamRuleView | null; onClose: () => void }

export function RuleDialog({ data, rule, onClose }: Props) {
  const t = useT()
  const [draft, setDraft] = useState<Draft>(() => (rule ? draftOf(rule, data) : newDraft(data.catalogue.apps[0]?.app ?? 'site')))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const locked = rule?.builtIn === true
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }))
  const roles = rolesOf(data.catalogue, draft.app)
  const actions = data.catalogue.actions.filter((action) => action.app === draft.app && (draft.effect === 'deny' || action.grantable))
  const who = draft.who.split(':')[0] ?? 'everyone'
  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault()
    setBusy(true)
    try {
      const body = requestOf(draft)
      await (rule ? httpApi.updateIamRule(rule.id, body) : httpApi.createIamRule(body))
      router.reload({ only: ['rules'] })
      notify(t('admin.permissions.rules.saved'))
      onClose()
    } catch (failure) {
      setError(failureText(t, failure))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t(rule ? 'admin.permissions.editor.edit' : 'admin.permissions.editor.new')} description={locked ? t('admin.permissions.editor.builtIn') : undefined} width={640}>
      <form onSubmit={submit} className="grid gap-3">
        <TextField label={t('admin.permissions.editor.name')} value={draft.name} onChange={(event) => set({ name: event.target.value })} disabled={locked} required autoFocus maxLength={120} />
        <TextField label={t('admin.permissions.editor.description')} value={draft.description} onChange={(event) => set({ description: event.target.value })} disabled={locked} maxLength={1000} />
        {locked ? null : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <div className="grid gap-1">
                <span className="text-xs text-muted-foreground">{t('admin.permissions.editor.effect')}</span>
                <Segmented
                  label={t('admin.permissions.editor.effect')}
                  value={draft.effect}
                  options={[
                    { id: 'deny', label: t('admin.permissions.deny') },
                    { id: 'allow', label: t('admin.permissions.allow') },
                  ]}
                  onChange={(effect) => set({ effect, actions: [], condition: 'always' })}
                />
              </div>
              <div className="min-w-40 flex-1">
                <SelectField label={t('admin.permissions.editor.app')} value={draft.app} onChange={(event) => set({ app: event.target.value, actions: [], scope: 'all', role: '', condition: 'always' })}>
                  {data.catalogue.apps.map((entry) => (
                    <option key={entry.app} value={entry.app}>
                      {appLabel(t, entry.app)}
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>
            <RuleActions actions={actions} value={draft.actions} onChange={(next) => set({ actions: next })} disabled={false} />
            <div className="grid gap-3 sm:grid-cols-2">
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
              {draft.effect === 'deny' && roles.length > 0 ? (
                <div className="grid gap-1">
                  <SelectField label={t('admin.permissions.editor.condition')} value={draft.condition} onChange={(event) => set({ condition: event.target.value === 'role_below' ? 'role_below' : 'always', role: event.target.value === 'role_below' ? (roles[roles.length - 1] ?? '') : '' })}>
                    <option value="always">{t('admin.permissions.editor.always')}</option>
                    <option value="role_below">{t('admin.permissions.editor.roleBelow')}</option>
                  </SelectField>
                </div>
              ) : (
                <p className="self-end pb-2 text-sm text-muted-foreground">{t('admin.permissions.editor.denyOnly')}</p>
              )}
              {draft.condition === 'role_below' && draft.effect === 'deny' ? (
                <SelectField label={t('admin.permissions.editor.role')} value={draft.role} onChange={(event) => set({ role: event.target.value })}>
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </SelectField>
              ) : null}
            </div>
            <div className="rounded-md bg-sidebar px-3 py-2 text-sm">
              <span className="mr-2 text-xs font-medium text-muted-foreground">{t('admin.permissions.editor.preview')}</span>
              {sentence(t, data, draft)}
            </div>
          </>
        )}
        <div className="flex items-center gap-2">
          <Switch checked={draft.enabled} label={t('admin.permissions.editor.enabled')} onChange={(enabled) => set({ enabled })} />
          <span className="text-sm">{t('admin.permissions.editor.enabled')}</span>
        </div>
        {error ? <Callout tone="warning">{error}</Callout> : null}
        <DialogActions>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant="filled" disabled={busy || draft.actions.length === 0 && !locked || draft.name.trim() === ''}>
            {t('admin.permissions.editor.save')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
