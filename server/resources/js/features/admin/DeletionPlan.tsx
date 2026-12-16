import Alert from '@mui/material/Alert'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import { useResource } from '@/http/resource'
import { deletionCache, loaders } from '@/http/resources'
import { useFormat, useT } from '@/i18n'

export function DeletionPlan({ id }: { id: number }) {
  const t = useT()
  const format = useFormat()
  const plan = useResource(deletionCache, String(id), loaders.deletion(id))
  return (
    <>
      <List dense aria-label={t('admin.users.plan.title')}>
        <ListItem>
          <ListItemText primary={t('admin.users.plan.files', { files: plan.files, folders: plan.folders, size: format.bytes(plan.bytes) })} />
        </ListItem>
        <ListItem>
          <ListItemText primary={t('admin.users.plan.hidden', { trash: format.bytes(plan.trashedBytes), versions: format.bytes(plan.versionBytes) })} />
        </ListItem>
        <ListItem>
          <ListItemText primary={t('admin.users.plan.sharing', { links: plan.links, shared: plan.sharedWithOthers })} />
        </ListItem>
        <ListItem>
          <ListItemText primary={t('admin.users.plan.tokens', { n: plan.appTokens })} />
        </ListItem>
      </List>
      <Alert severity="info">{t('admin.users.plan.keep', { days: plan.retentionDays })}</Alert>
    </>
  )
}
