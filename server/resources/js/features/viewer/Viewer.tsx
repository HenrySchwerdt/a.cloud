import { Suspense, type KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT, useFormat } from '@/i18n'
import { useResource } from '@/http/resource'
import { textCache, loadText } from '@/http/text'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { Button, IconButton, IconLink } from '@/ui/Button'
import { FullscreenDialog } from '@/ui/FullscreenDialog'
import { Skeleton } from '@/ui/Skeleton'
import { stepTo, targetFor, viewerKind, type ViewerItem } from './viewerState'
import styles from './viewer.module.css'
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, DownloadIcon, UserPlusIcon } from 'lucide-react'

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
          <Button variant="filled" icon={DownloadIcon} href={downloadUrl} download>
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
    <FullscreenDialog label={item.name} onClose={onClose} onKeyDown={onKeyDown}>
      <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, height: 64, px: 1.5, background: 'linear-gradient(#000a, transparent)', '& .MuiIconButton-root': { color: '#f2f2f2' } }}>
        <IconButton icon={ArrowLeftIcon} label={t('viewer.close')} onClick={onClose} />
        <FileTypeIcon mime={item.mime} name={item.name} isDir={false} />
        <Typography variant="subtitle1" component="h2" noWrap sx={{ flex: 1, minWidth: 0 }}>
          {item.name}
        </Typography>
        <Typography variant="body2" aria-live="polite" sx={{ color: '#c4c7c5', display: { xs: 'none', sm: 'block' } }}>
          {t('viewer.position', { index: index + 1, total: items.length })}
        </Typography>
        {onShare ? <IconButton icon={UserPlusIcon} label={t('files.action.share')} onClick={() => onShare(item.id)} /> : null}
        <IconLink href={downloadUrl(item.id)} icon={DownloadIcon} label={t('files.action.download')} download />
      </Box>
      <div className={styles.stage}>
        <Stage item={item} url={contentUrl(item.id)} downloadUrl={downloadUrl(item.id)} />
      </div>
      {previous !== null ? (
        <Box className={`${styles.nav} ${styles.prev}`}>
          <IconButton icon={ChevronLeftIcon} label={t('viewer.previous')} onClick={() => onNavigate(previous)} />
        </Box>
      ) : null}
      {next !== null ? (
        <Box className={`${styles.nav} ${styles.next}`}>
          <IconButton icon={ChevronRightIcon} label={t('viewer.next')} onClick={() => onNavigate(next)} />
        </Box>
      ) : null}
    </FullscreenDialog>
  )
}
