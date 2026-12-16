import { useState } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import Paper from '@mui/material/Paper'
import Slide from '@mui/material/Slide'
import Typography from '@mui/material/Typography'
import { useFormat, useT } from '@/i18n'
import { Button, IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { ProgressBar } from '@/ui/ProgressBar'
import type { UploadItem } from './queueState'
import { uploads, useUploads } from './uploads'
import { ChevronDownIcon, ChevronUpIcon, CircleCheckIcon, RefreshCwIcon, XIcon } from 'lucide-react'

function Row({ item }: { item: UploadItem }) {
  const t = useT()
  const format = useFormat()
  const fraction = item.size > 0 ? item.loaded / item.size : item.status === 'done' ? 1 : 0
  const running = item.status === 'uploading' || item.status === 'queued'
  return (
    <ListItem sx={{ gap: 2, py: 1.25, px: 2, alignItems: 'flex-start' }}>
      <Box sx={{ pt: 0.25 }}>
        <FileTypeIcon mime={item.mime} name={item.name} isDir={false} />
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="body1" noWrap title={item.name}>
          {item.name}
        </Typography>
        {running ? (
          <>
            <Typography variant="body2" color="text.secondary">
              {item.status === 'queued' ? t('upload.waiting') : `${format.bytes(item.loaded)} / ${format.bytes(item.size)}`}
            </Typography>
            <Box sx={{ mt: 0.75 }}>
              <ProgressBar value={fraction} label={t('upload.progressOf', { name: item.name })} />
            </Box>
          </>
        ) : null}
        {item.status === 'conflict' ? (
          <>
            <Typography variant="body2" color="text.secondary">
              {t('upload.conflict')}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
              <Button compact onClick={() => uploads.resolveConflict(item.id, 'rename')}>
                {t('upload.keepBoth')}
              </Button>
              <Button compact onClick={() => uploads.resolveConflict(item.id, 'replace')}>
                {t('upload.replace')}
              </Button>
            </Box>
          </>
        ) : null}
        {item.status === 'error' ? (
          <Typography variant="body2" color="error">
            {item.errorMessage ?? t('upload.failed')}
          </Typography>
        ) : null}
        {item.status === 'cancelled' ? (
          <Typography variant="body2" color="text.secondary">
            {t('upload.cancelled')}
          </Typography>
        ) : null}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', height: 24 }}>
        {item.status === 'done' ? <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'success.main' }}><Icon icon={CircleCheckIcon} size={20} /></Box> : null}
        {item.status === 'error' || item.status === 'cancelled' ? <IconButton small icon={RefreshCwIcon} label={t('upload.retry')} onClick={() => uploads.retry(item.id)} /> : null}
        {running || item.status === 'conflict' ? <IconButton small icon={XIcon} label={t('upload.cancel')} onClick={() => uploads.cancel(item.id)} /> : null}
      </Box>
    </ListItem>
  )
}

export function UploadCard() {
  const t = useT()
  const items = useUploads()
  const [collapsed, setCollapsed] = useState(false)
  const active = items.filter((item) => item.status === 'queued' || item.status === 'uploading').length
  const waiting = items.filter((item) => item.status === 'conflict').length
  const failed = items.filter((item) => item.status === 'error').length
  const finished = items.every((item) => item.status !== 'queued' && item.status !== 'uploading' && item.status !== 'conflict')
  const title =
    active > 0
      ? t.plural('upload.uploading', active)
      : waiting > 0
        ? t.plural('upload.needsAnswer', waiting)
        : failed > 0
          ? t.plural('upload.someFailed', failed)
          : t.plural('upload.complete', items.filter((item) => item.status === 'done').length)
  return (
    <Slide in={items.length > 0} direction="up" mountOnEnter unmountOnExit>
      <Paper
        component="section"
        aria-label={t('upload.region')}
        elevation={3}
        sx={{ position: 'fixed', right: { xs: 8, sm: 24 }, bottom: { xs: 80, sm: 0 }, width: 360, maxWidth: 'calc(100vw - 16px)', zIndex: 'snackbar', borderRadius: { xs: 2, sm: '8px 8px 0 0' }, overflow: 'hidden', backgroundColor: 'surfaceContainer' }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, height: 48, pl: 2, pr: 1, backgroundColor: 'inverse.surface', color: 'inverse.onSurface', '& .MuiIconButton-root': { color: 'inherit' } }}>
          <Typography variant="subtitle1" component="h2" role="status" aria-live="polite" sx={{ flex: 1, color: 'inherit' }}>
            {title}
          </Typography>
          {active + waiting > 0 ? (
            <Button compact onClick={() => uploads.cancelAll()}>
              {t('upload.cancelAll')}
            </Button>
          ) : null}
          <IconButton icon={collapsed ? ChevronUpIcon : ChevronDownIcon} label={collapsed ? t('upload.expand') : t('upload.collapse')} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)} tip={false} />
          {finished ? <IconButton icon={XIcon} label={t('common.close')} onClick={() => uploads.clearFinished()} tip={false} /> : null}
        </Box>
        {collapsed ? null : (
          <List disablePadding className="scroll-thin" sx={{ maxHeight: 264, overflowY: 'auto' }}>
            {items.map((item) => (
              <Row key={item.id} item={item} />
            ))}
          </List>
        )}
      </Paper>
    </Slide>
  )
}
