import { useResource } from '@/http/resource'
import { deletionCache, loaders } from '@/http/resources'
import { useFormat, useT } from '@/i18n'
import { Callout } from '@/ui/Callout'

export function DeletionPlan({ id }: { id: number }) {
  const t = useT()
  const format = useFormat()
  const plan = useResource(deletionCache, String(id), loaders.deletion(id))
  return (
    <div className="grid gap-3">
      <ul aria-label={t('admin.users.plan.title')} className="grid list-disc gap-1 pl-5 text-sm">
        <li>{t('admin.users.plan.files', { files: plan.files, folders: plan.folders, size: format.bytes(plan.bytes) })}</li>
        <li>{t('admin.users.plan.hidden', { trash: format.bytes(plan.trashedBytes), versions: format.bytes(plan.versionBytes) })}</li>
        <li>{t('admin.users.plan.sharing', { links: plan.links, shared: plan.sharedWithOthers })}</li>
        <li>{t('admin.users.plan.tokens', { n: plan.appTokens })}</li>
      </ul>
      <Callout>{t('admin.users.plan.keep', { days: plan.retentionDays })}</Callout>
    </div>
  )
}
