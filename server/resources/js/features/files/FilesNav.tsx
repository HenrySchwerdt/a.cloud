import { usePage } from '@inertiajs/react'
import List from '@mui/material/List'
import Typography from '@mui/material/Typography'
import type { FileEntry, FolderView, Me } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { NavItem } from '@/ui/NavItem'
import { ProgressBar } from '@/ui/ProgressBar'
import { Icon } from '@/ui/Icon'
import { useDropTarget } from '@/ui/hooks/dnd'
import { moveEntries, trashEntries } from './fileVisits'
import styles from './nav.module.css'

type PageProps = { view?: FolderView; entries?: FileEntry[]; me: Me | null }

function pick(ids: readonly number[], pool: readonly FileEntry[]): FileEntry[] {
  return pool.filter((entry) => ids.includes(entry.id))
}

export function FilesNav() {
  const t = useT()
  const { url, props } = usePage<PageProps>()
  const path = new URL(url, 'http://local').pathname
  const pool = props.view?.entries ?? props.entries ?? []
  const rootId = props.view?.crumbs[0]?.id ?? null
  const fromParent = props.view?.folder.id ?? null
  const rootDrop = useDropTarget({
    enabled: rootId !== null && fromParent !== null && rootId !== fromParent,
    onEntries: (ids) => {
      if (rootId !== null && fromParent !== null) moveEntries(pick(ids, pool), fromParent, rootId, t('nav.myFiles'))
    },
  })
  const trashDrop = useDropTarget({ onEntries: (ids) => trashEntries(pick(ids, pool)) })
  const isMine = path === '/files' || path.startsWith('/files/folders')
  return (
    <List component="nav" aria-label={t('nav.files')} disablePadding className={styles.nav}>
      <NavItem href="/files/home" icon="home" label={t('nav.home')} active={path === '/files/home'} filledWhenActive={false} />
      <NavItem href="/files" icon="hard_drive" label={t('nav.myFiles')} active={isMine} drop={rootDrop} filledWhenActive={false} />
      <NavItem href="/files/shared" icon="group" label={t('nav.shared')} active={path === '/files/shared'} filledWhenActive={false} />
      <NavItem href="/files/recent" icon="schedule" label={t('nav.recent')} active={path === '/files/recent'} filledWhenActive={false} />
      <NavItem href="/files/starred" icon="star" label={t('nav.starred')} active={path === '/files/starred'} filledWhenActive={false} />
      <div className={styles.separator} role="separator" />
      <NavItem href="/files/trash" icon="delete" label={t('nav.trash')} active={path === '/files/trash'} drop={trashDrop} filledWhenActive={false} />
      {props.me ? <StorageMeter me={props.me} /> : null}
    </List>
  )
}

function StorageMeter({ me }: { me: Me }) {
  const t = useT()
  const format = useFormat()
  const { used, quota } = me.usage
  const fraction = quota ? used / quota : 0
  return (
    <section className={styles.storage} aria-label={t('nav.storage')}>
      <div className={styles.storageHead}>
        <Icon name="cloud" size={20} />
        <Typography variant="subtitle2">{t('nav.storage')}</Typography>
      </div>
      {quota ? <ProgressBar value={fraction} tone="meter" label={t('nav.storage')} /> : null}
      <Typography variant="body2" color="text.secondary">
        {quota ? t('nav.storageUsedOf', { used: format.bytes(used), quota: format.bytes(quota) }) : t('nav.storageUsed', { used: format.bytes(used) })}
      </Typography>
    </section>
  )
}
