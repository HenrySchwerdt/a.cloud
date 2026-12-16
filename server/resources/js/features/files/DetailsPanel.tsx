import { Suspense, useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import ListItemText from '@mui/material/ListItemText'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import type { FileEntry } from '@/types/api'
import { useResource } from '@/http/resource'
import { sharesCache, versionsCache, loaders } from '@/http/resources'
import { urls } from '@/http/url'
import { tNow, useFormat, useT } from '@/i18n'
import { AccessSentence } from '@/features/share'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { fileKind } from '@/ui/fileKind'
import { Icon } from '@/ui/Icon'
import { Skeleton } from '@/ui/Skeleton'
import { notify } from '@/ui/hooks/snackbar'
import { isPanel, type Panel } from './viewState'
import { ClockIcon, LinkIcon, UserPlusIcon, UsersRoundIcon, XIcon } from 'lucide-react'

type Props = {
  entry: FileEntry
  tab: Panel
  onTab: (tab: Panel) => void
  onClose: () => void
  onShare: (entry: FileEntry) => void
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <>
      <Typography variant="body1" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body1">{value}</Typography>
    </>
  )
}

function DetailsTab({ entry }: { entry: FileEntry }) {
  const t = useT()
  const format = useFormat()
  const kind = fileKind(entry.mime, entry.name, entry.isDir)
  const [broken, setBroken] = useState(false)
  return (
    <>
      <Box sx={{ display: 'grid', placeItems: 'center', height: 168, mb: 2, borderRadius: 2, overflow: 'hidden', backgroundColor: 'surfaceContainer' }}>
        {entry.hasThumbnail && !entry.isDir && !broken ? (
          <Box component="img" src={urls.thumbnail(entry, 1024)} alt="" onError={() => setBroken(true)} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <FileTypeIcon mime={entry.mime} name={entry.name} isDir={entry.isDir} size={72} shared={entry.isShared} />
        )}
      </Box>
      <Suspense fallback={<Skeleton height={64} />}>
        <AccessSentence entry={entry} />
      </Suspense>
      <Box sx={{ display: 'grid', gridTemplateColumns: '104px 1fr', rowGap: 1.25, mt: 2 }}>
        <Fact label={t('details.type')} value={t(`kind.${kind}`)} />
        {entry.isDir ? null : <Fact label={t('details.size')} value={format.bytes(entry.size)} />}
        <Fact label={t('details.owner')} value={entry.owner.displayName} />
        <Fact label={t('details.modified')} value={entry.modifiedBy ? t('files.modifiedBy', { when: format.dateTime(entry.modifiedAt), name: entry.modifiedBy.displayName }) : format.dateTime(entry.modifiedAt)} />
        <Fact label={t('details.created')} value={format.dateTime(entry.createdAt)} />
      </Box>
    </>
  )
}

function VersionsTab({ entry }: { entry: FileEntry }) {
  const t = useT()
  const format = useFormat()
  const versions = useResource(versionsCache, String(entry.id), loaders.versions(entry.id))
  if (versions.length === 0) return <Typography color="text.secondary">{t('details.versions.none')}</Typography>
  return (
    <List disablePadding>
      {versions.map((version, index) => (
        <ListItem
          key={version.id}
          disableGutters
          secondaryAction={
            index > 0 && entry.canEdit ? (
              <Button
                compact
                onClick={() =>
                  router.post(`/versions/${version.id}/restore`, {}, {
                    preserveScroll: true,
                    preserveState: true,
                    only: ['view', 'entries'],
                    onSuccess: () => {
                      versionsCache.invalidate(String(entry.id))
                      notify(tNow('details.versions.restored'))
                    },
                  })
                }
              >
                {t('details.versions.restore')}
              </Button>
            ) : undefined
          }
        >
          <ListItemAvatar sx={{ minWidth: 40 }}>
            <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={ClockIcon} size={20} /></Box>
          </ListItemAvatar>
          <ListItemText primary={format.dateTime(version.modifiedAt)} secondary={index === 0 ? t('details.versions.current') : format.bytes(version.size)} />
        </ListItem>
      ))}
    </List>
  )
}

function AccessTab({ entry, onShare }: { entry: FileEntry; onShare: (entry: FileEntry) => void }) {
  const t = useT()
  const shares = useResource(sharesCache, String(entry.id), loaders.shares(entry.id))
  return (
    <>
      <List disablePadding>
        <ListItem disableGutters>
          <ListItemAvatar>
            <Avatar name={entry.owner.displayName} id={entry.owner.id} size={32} />
          </ListItemAvatar>
          <ListItemText primary={entry.owner.displayName} secondary={t('share.owner')} />
        </ListItem>
        {shares.map((share) => (
          <ListItem key={share.id} disableGutters>
            <ListItemAvatar>
              {share.grantee.kind === 'user' ? (
                <Avatar name={share.grantee.person.displayName} id={share.grantee.person.id} size={32} />
              ) : (
                <Box sx={{ width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center', backgroundColor: 'surfaceContainerHigh' }}>
                  <Icon icon={share.grantee.kind === 'group' ? UsersRoundIcon : LinkIcon} size={20} />
                </Box>
              )}
            </ListItemAvatar>
            <ListItemText
              primary={share.grantee.kind === 'user' ? share.grantee.person.displayName : share.grantee.kind === 'group' ? share.grantee.name : t('share.anyoneWithLink')}
              secondary={share.role === 'editor' ? t('share.role.editor') : t('share.role.viewer')}
            />
          </ListItem>
        ))}
      </List>
      {entry.canShare ? (
        <Box sx={{ mt: 2 }}>
          <Button variant="outlined" icon={UserPlusIcon} onClick={() => onShare(entry)}>
            {t('details.manageAccess')}
          </Button>
        </Box>
      ) : null}
    </>
  )
}

export function DetailsPanel({ entry, tab, onTab, onClose, onShare }: Props) {
  const t = useT()
  const tabs: readonly Panel[] = entry.isDir ? ['details', 'access'] : ['details', 'versions', 'access']
  const active = tabs.includes(tab) ? tab : 'details'
  return (
    <Box component="aside" aria-label={t('files.action.details')} sx={{ flex: 'none', width: 'var(--panel-width)', display: 'flex', flexDirection: 'column', borderLeft: '1px solid', borderColor: 'divider', backgroundColor: 'background.paper' }}>
      <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pl: 3, pr: 1, py: 1.5 }}>
        <FileTypeIcon mime={entry.mime} name={entry.name} isDir={entry.isDir} />
        <Typography variant="subtitle1" noWrap title={entry.name} sx={{ flex: 1, minWidth: 0 }}>
          {entry.name}
        </Typography>
        <IconButton icon={XIcon} label={t('common.close')} onClick={onClose} />
      </Box>
      <Tabs value={active} onChange={(_event, next: string) => (isPanel(next) ? onTab(next) : undefined)} variant="fullWidth" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
        {tabs.map((id) => (
          <Tab key={id} value={id} label={t(`details.tab.${id}`)} />
        ))}
      </Tabs>
      <Box role="tabpanel" className="scroll-thin" sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 3 }}>
        <Suspense fallback={<Skeleton height={96} />}>
          {active === 'details' ? <DetailsTab entry={entry} /> : null}
          {active === 'versions' ? <VersionsTab entry={entry} /> : null}
          {active === 'access' ? <AccessTab entry={entry} onShare={onShare} /> : null}
        </Suspense>
      </Box>
    </Box>
  )
}
