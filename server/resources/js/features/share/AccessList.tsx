import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { FileEntry, Role, ShareView } from '@/types/api'
import { httpApi } from '@/http/client'
import { useResource } from '@/http/resource'
import { loaders, sharesCache } from '@/http/resources'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Select } from '@/ui/kit'
import { Icon } from '@/ui/Icon'
import { notifyError } from '@/ui/hooks/snackbar'
import { removeShare, replaceShare } from './shareCache'
import { failureText } from '@/i18n/serverErrors'
import { UsersRoundIcon } from 'lucide-react'

function Row({ nodeId, share }: { nodeId: number; share: ShareView }) {
  const t = useT()
  const { grantee } = share
  if (grantee.kind === 'link') return null
  const name = grantee.kind === 'user' ? grantee.person.displayName : grantee.name
  const fail = (failure: unknown) => notifyError(failureText(t, failure))
  const change = (value: string) => {
    if (value === 'remove') {
      httpApi.deleteShare(share.id).then(() => removeShare(nodeId, share.id), fail)
      return
    }
    const role: Role = value === 'editor' ? 'editor' : 'viewer'
    httpApi.updateShare(share.id, { role, expiresAt: share.expiresAt, password: { kind: 'keep' } }).then((saved) => replaceShare(nodeId, saved), fail)
  }
  return (
    <ListItem sx={{ px: 0, minHeight: 56 }} secondaryAction={
      <Select
        label={t('share.roleFor', { name })}
        value={share.role}
        onChange={change}
        options={[
          { value: 'viewer', label: t('share.role.viewer'), text: t('share.role.viewer'), description: t('share.role.viewerHint') },
          { value: 'editor', label: t('share.role.editor'), text: t('share.role.editor'), description: t('share.role.editorHint') },
          { value: 'remove', label: t('share.remove'), text: t('share.remove') },
        ]}
      />
    }>
      <ListItemAvatar>
        {grantee.kind === 'user' ? (
          <Avatar name={name} id={grantee.person.id} size={36} />
        ) : (
          <Box sx={{ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', backgroundColor: 'surfaceContainerHigh' }}>
            <Icon icon={UsersRoundIcon} size={20} />
          </Box>
        )}
      </ListItemAvatar>
      <ListItemText primary={name} secondary={grantee.kind === 'user' ? grantee.person.username : t('share.group')} />
    </ListItem>
  )
}

export function AccessList({ entry }: { entry: FileEntry }) {
  const t = useT()
  const shares = useResource(sharesCache, String(entry.id), loaders.shares(entry.id))
  return (
    <section aria-labelledby="share-access-title">
      <Typography id="share-access-title" variant="subtitle2" sx={{ mt: 2 }}>
        {t('share.peopleWithAccess')}
      </Typography>
      <List disablePadding>
        <ListItem sx={{ px: 0, minHeight: 56 }} secondaryAction={<Typography variant="body1" color="text.secondary">{t('share.owner')}</Typography>}>
          <ListItemAvatar>
            <Avatar name={entry.owner.displayName} id={entry.owner.id} size={36} />
          </ListItemAvatar>
          <ListItemText primary={entry.owner.displayName} secondary={entry.owner.username} />
        </ListItem>
        {shares.map((share) => (
          <Row key={share.id} nodeId={entry.id} share={share} />
        ))}
      </List>
    </section>
  )
}
