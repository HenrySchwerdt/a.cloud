import { useT } from '@/i18n'
import { Card } from '@/ui/Card'
import { Tag } from '@/ui/kit'
import type { IamAppView, IamCatalogueView } from '@/types/api'
import { appLabel } from './ruleText'
import { actionSummary, roleSummary } from './catalogueText'

const STEPS = ['admin.permissions.how.1', 'admin.permissions.how.2', 'admin.permissions.how.3', 'admin.permissions.how.4'] as const

function AppRoles({ app, catalogue }: { app: IamAppView; catalogue: IamCatalogueView }) {
  const t = useT()
  const summaries = new Map(catalogue.actions.map((action) => [action.id, actionSummary(t, action.id, action.summary)]))
  return (
    <Card title={appLabel(t, app.app)}>
      <ol className="m-0 grid list-none gap-3 p-0">
        {app.roles.map((role) => (
          <li key={role.name} className="grid gap-1 border-t border-border pt-3 first:border-0 first:pt-0">
            <p className="flex items-center gap-2">
              <span className="text-base font-medium">{role.name}</span>
              <Tag>{t('admin.permissions.roles.level', { level: role.level })}</Tag>
              <span className="text-sm text-subtle">{t('admin.permissions.roles.actions', { n: role.actions.length })}</span>
            </p>
            <p className="text-sm text-muted-foreground">{roleSummary(t, app.app, role.name, role.summary)}</p>
            <ul className="m-0 grid list-disc gap-0.5 pl-5 text-sm">
              {role.actions.map((id) => (
                <li key={id}>{summaries.get(id) ?? id}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Card>
  )
}

export function RolesPanel({ catalogue }: { catalogue: IamCatalogueView }) {
  const t = useT()
  return (
    <div className="grid gap-4">
      <Card title={t('admin.permissions.how.title')} description={t('admin.permissions.how.lead')}>
        <ol className="m-0 grid list-none gap-2 p-0">
          {STEPS.map((key, index) => (
            <li key={key} className="flex gap-3 text-sm">
              <span className="grid size-5 shrink-0 place-items-center rounded-sm bg-muted text-xs font-medium">{index + 1}</span>
              <span>{t(key)}</span>
            </li>
          ))}
        </ol>
      </Card>
      <p className="text-sm text-muted-foreground">{t('admin.permissions.roles.lead')}</p>
      <div className="grid gap-4 lg:grid-cols-3">
        {catalogue.apps.map((app) => (
          <AppRoles key={app.app} app={app} catalogue={catalogue} />
        ))}
      </div>
      <p className="text-sm text-subtle">{t('admin.permissions.roles.also')}</p>
    </div>
  )
}
