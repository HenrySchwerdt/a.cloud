import { Suspense, type KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import Dialog from '@mui/material/Dialog'
import Fade from '@mui/material/Fade'
import MuiIconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useT, useFormat } from '@/i18n'
import { useResource } from '@/http/resource'
import { textCache, loadText } from '@/http/text'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { Button, IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Skeleton } from '@/ui/Skeleton'
import { stepTo, targetFor, viewerKind, type ViewerItem } from './viewerState'
import styles from './viewer.module.css'

export type ViewerProps = {
  items: readonly ViewerItem[]
  openId: number
  contentUrl: (id: number) => string
  downloadUrl: (id: number) => string
  onNavigate: (id: number) => void
  onClose: () => void
  onShare?: (id: number) => void
}

function TextBody({ url }: { url: string }) {
  const text = useResource(textCache, url, () => loadText(url))
  return <pre className={`${styles.text} scroll-thin`}>{text}</pre>
}

function Stage({ item, url, downloadUrl }: { item: ViewerItem; url: string; downloadUrl: string }) {
  const t = useT()
  const format = useFormat()
  switch (viewerKind(item)) {
    case 'image':
      return <img key={item.id} className={styles.image} src={url} alt={item.name} />
    case 'pdf':
      return <iframe key={item.id} className={styles.frame} src={url} title={item.name} />
    case 'video':
      return <video key={item.id} className={styles.video} src={url} controls autoPlay aria-label={item.name} />
    case 'audio':
      return (
        <div className={styles.audio}>
          <FileTypeIcon mime={item.mime} name={item.name} isDir={false} size={96} />
          <audio key={item.id} src={url} controls aria-label={item.name} />
        </div>
      )
    case 'text':
      return (
        <Suspense fallback={<Skeleton height={240} width={480} />}>
          <TextBody url={url} />
        </Suspense>
      )
    case 'none':
      return (
        <div className={styles.none}>
          <FileTypeIcon mime={item.mime} name={item.name} isDir={false} size={96} />
          <p>{t('viewer.noPreview')}</p>
          <p className={styles.meta}>{format.bytes(item.size)}</p>
          <Button variant="filled" icon="download" href={downloadUrl} download>
            {t('files.action.download')}
          </Button>
        </div>
      )
  }
}

export default function Viewer({ items, openId, contentUrl, downloadUrl, onNavigate, onClose, onShare }: ViewerProps) {
  const t = useT()
  const index = items.findIndex((item) => item.id === openId)
  const item = items[index]
  const previous = stepTo(items, openId, -1)
  const next = stepTo(items, openId, 1)
  const onKeyDown = (event: KeyboardEvent) => {
    const target = targetFor(items, openId, event.key)
    if (target !== null) {
      event.preventDefault()
      onNavigate(target)
    }
  }
  if (!item) return null
  return (
    <Dialog
      fullScreen
      open
      onClose={onClose}
      slots={{ transition: Fade }}
      slotProps={{ paper: { sx: { backgroundColor: 'rgb(18 18 18 / 0.98)', color: '#f2f2f2', backgroundImage: 'none' }, onKeyDown, 'aria-label': item.name } }}
    >
      <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, height: 64, px: 1.5, background: 'linear-gradient(#000a, transparent)', '& .MuiIconButton-root': { color: '#f2f2f2' } }}>
        <IconButton icon="arrow_back" label={t('viewer.close')} onClick={onClose} />
        <FileTypeIcon mime={item.mime} name={item.name} isDir={false} />
        <Typography variant="subtitle1" component="h2" noWrap sx={{ flex: 1, minWidth: 0 }}>
          {item.name}
        </Typography>
        <Typography variant="body2" aria-live="polite" sx={{ color: '#c4c7c5', display: { xs: 'none', sm: 'block' } }}>
          {t('viewer.position', { index: index + 1, total: items.length })}
        </Typography>
        {onShare ? <IconButton icon="person_add" label={t('files.action.share')} onClick={() => onShare(item.id)} /> : null}
        <Tooltip title={t('files.action.download')}>
          <MuiIconButton component="a" href={downloadUrl(item.id)} download aria-label={t('files.action.download')}>
            <Icon name="download" />
          </MuiIconButton>
        </Tooltip>
      </Box>
      <div className={styles.stage}>
        <Stage item={item} url={contentUrl(item.id)} downloadUrl={downloadUrl(item.id)} />
      </div>
      {previous !== null ? (
        <Box className={`${styles.nav} ${styles.prev}`}>
          <IconButton icon="chevron_left" label={t('viewer.previous')} onClick={() => onNavigate(previous)} />
        </Box>
      ) : null}
      {next !== null ? (
        <Box className={`${styles.nav} ${styles.next}`}>
          <IconButton icon="chevron_right" label={t('viewer.next')} onClick={() => onNavigate(next)} />
        </Box>
      ) : null}
    </Dialog>
  )
}
