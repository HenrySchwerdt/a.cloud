import { Form, Link, router, usePage } from '@inertiajs/react'
import { Suspense, type ReactNode } from 'react'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'
import MuiIconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import type { FileEntry, FolderView, PublicShare as PublicShareData } from '@/types/api'
import { urls } from '@/http/url'
import { useFormat, useT } from '@/i18n'
import { LocaleSelect } from '@/i18n/LocaleSelect'
import { Viewer } from '@/features/viewer'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { TextField } from '@/ui/Fields'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { Icon } from '@/ui/Icon'
import { LogoMark } from '@/ui/Logo'
import { withParams, parseOpen } from './publicUrl'
import styles from './public.module.css'
import { serverError } from '@/i18n/serverErrors'

type Props = { share: PublicShareData; view: FolderView | null }

function Header({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className={styles.header}>
      <LogoMark size={32} />
      <h1 className={styles.title}>{title}</h1>
      {children}
      <LocaleSelect />
    </header>
  )
}

export function PublicShare({ share, view }: Props) {
  const t = useT()
  const format = useFormat()
  const page = usePage()
  const token = new URL(page.url, 'http://local').pathname.split('/')[2] ?? ''
  const openId = parseOpen(page.url)
  const needsPassword = share.needsPassword
  const entry = share.entry
  const folderEntries: readonly FileEntry[] = view?.entries ?? []
  if (needsPassword || !entry) {
    return (
      <div className={styles.page}>
        <Header title={t('public.protected')} />
        <main className={styles.center}>
          <EmptyState illustration="lock" title={t('public.protected')} body={t('public.protectedBody')} />
          <Form action={`/s/${token}/unlock`} method="post" className={styles.unlock} resetOnError>
            {({ errors, processing }) => (
              <>
                <TextField name="password" type="password" label={t('auth.password')} error={serverError(t, errors.password)} autoFocus required />
                <Button type="submit" variant="filled" disabled={processing}>
                  {t('public.unlock')}
                </Button>
              </>
            )}
          </Form>
        </main>
      </div>
    )
  }
  const rows = entry.isDir ? folderEntries : [entry]
  const viewerItems = rows.filter((row) => !row.isDir)
  return (
    <div className={styles.page}>
      <Header title={entry.name}>
        {!entry.isDir ? (
          <a href={urls.publicContent(token, entry.id, true)} download className={styles.download}>
            <Button variant="filled" icon="download">
              {t('files.action.download')}
            </Button>
          </a>
        ) : null}
      </Header>
      <main className={styles.surface}>
        {entry.isDir && view ? (
          <nav aria-label={t('files.breadcrumbs')} className={styles.crumbs}>
            {view.crumbs.map((crumb, index) => (
              <span key={crumb.id} className={styles.crumb}>
                {index > 0 ? <Icon name="chevron_right" size={20} /> : null}
                {index === view.crumbs.length - 1 ? (
                  <strong aria-current="page">{crumb.name}</strong>
                ) : (
                  <Link href={index === 0 ? `/s/${token}` : `/s/${token}/folders/${crumb.id}`} className={`${styles.link} sl`}>
                    {crumb.name}
                  </Link>
                )}
              </span>
            ))}
          </nav>
        ) : null}
        {rows.length === 0 ? (
          <EmptyState illustration="folder" title={t('empty.folder.title')} />
        ) : (
          <List disablePadding sx={{ width: 'min(100%, 880px)', mx: 'auto' }}>
            {rows.map((row) => (
              <ListItem
                key={row.id}
                disablePadding
                divider
                secondaryAction={
                  row.isDir ? undefined : (
                    <MuiIconButton component="a" href={urls.publicContent(token, row.id, true)} download aria-label={t('files.action.download')}>
                      <Icon name="download" size={20} />
                    </MuiIconButton>
                  )
                }
              >
                {row.isDir ? (
                  <ListItemButton href={`/s/${token}/folders/${row.id}`} sx={{ minHeight: 56, borderRadius: 0, gap: 2 }}>
                  <FileTypeIcon mime={row.mime} name={row.name} isDir={row.isDir} />
                  <ListItemText primary={row.name} slotProps={{ primary: { noWrap: true } }} />
                  <Typography variant="body2" color="text.secondary" sx={{ pr: row.isDir ? 0 : 5 }}>
                    {row.isDir ? format.modified(row.modifiedAt) : format.bytes(row.size)}
                  </Typography>
                  </ListItemButton>
                ) : (
                  <ListItemButton onClick={() => router.replace({ url: withParams(page.url, row.id), preserveScroll: true, preserveState: true })} sx={{ minHeight: 56, borderRadius: 0, gap: 2 }}>
                  <FileTypeIcon mime={row.mime} name={row.name} isDir={row.isDir} />
                  <ListItemText primary={row.name} slotProps={{ primary: { noWrap: true } }} />
                  <Typography variant="body2" color="text.secondary" sx={{ pr: row.isDir ? 0 : 5 }}>
                    {row.isDir ? format.modified(row.modifiedAt) : format.bytes(row.size)}
                  </Typography>
                  </ListItemButton>
                )}
              </ListItem>
            ))}
          </List>
        )}
      </main>
      <Suspense fallback={null}>
        {openId ? (
          <Viewer
            items={viewerItems}
            openId={openId}
            contentUrl={(id) => urls.publicContent(token, id)}
            downloadUrl={(id) => urls.publicContent(token, id, true)}
            onNavigate={(id) => router.replace({ url: withParams(page.url, id), preserveScroll: true, preserveState: true })}
            onClose={() => router.replace({ url: withParams(page.url, null), preserveScroll: true, preserveState: true })}
          />
        ) : null}
      </Suspense>
    </div>
  )
}
