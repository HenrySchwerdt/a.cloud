import { useState, type FormEvent } from 'react'
import { router } from '@inertiajs/react'
import type { GroupView, StorageSummaryView, TeamFolderView } from '@/types/api'
import { useT } from '@/i18n'
import { serverError } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Callout } from '@/ui/Callout'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { EmptyNote } from '@/ui/EmptyNote'
import { TextField } from '@/ui/Fields'
import { Page } from '@/ui/Page'
import { Toolbar } from '@/ui/Toolbar'
import { StorageSummary } from './storage/StorageSummary'
import { TeamFolderCard } from './TeamFolderCard'
import { bytesFromGigabytes } from './teamFolderQuota'
import { PlusIcon } from 'lucide-react'

const keep = { preserveScroll: true, preserveState: true } as const

export function TeamFoldersView({ folders, groups, summary }: { folders: TeamFolderView[]; groups: GroupView[]; summary: StorageSummaryView }) {
  const t = useT()
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function create(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    router.post(
      '/admin/team-folders',
      { name: String(data.get('name') ?? ''), quotaBytes: bytesFromGigabytes(String(data.get('quota') ?? '')) },
      {
        ...keep,
        onSuccess: () => {
          setCreating(false)
          setError(null)
        },
        onError: (errors) => setError(serverError(t, errors.name ?? errors.quotaBytes) ?? t('error.generic')),
      },
    )
  }

  const add = (
    <Button variant="filled" icon={PlusIcon} onClick={() => setCreating(true)}>
      {t('admin.teams.create')}
    </Button>
  )
  return (
    <Page title={t('admin.teams.title')} lead={t('admin.teams.lead')}>
      <StorageSummary summary={summary} />
      <h2 className="mb-2 text-sm font-medium text-muted-foreground">{t('admin.storage.teamsTitle')}</h2>
      <Toolbar label={t('admin.teams.title')} end={add}>
        <span className="text-sm text-muted-foreground">{t('admin.teams.count', { n: folders.length })}</span>
      </Toolbar>
      <div className="grid gap-4">
        {folders.some((folder) => folder.deletedAt !== null) ? <Callout>{t('admin.teams.deletedNote')}</Callout> : null}
        {folders.length === 0 ? (
          <EmptyNote title={t('admin.teams.empty')} action={add}>
            {t('admin.teams.emptyBody')}
          </EmptyNote>
        ) : (
          <ul aria-label={t('admin.teams.title')} className="overflow-hidden rounded-md border border-border">
            {folders.map((folder) => (
              <TeamFolderCard key={folder.id} folder={folder} groups={groups} />
            ))}
          </ul>
        )}
      </div>
      {creating ? (
        <Dialog open onOpenChange={(open) => (open ? undefined : setCreating(false))} title={t('admin.teams.create')} description={t('admin.teams.createBody')} width={480}>
          <form onSubmit={create} className="grid gap-3">
            <TextField name="name" label={t('admin.teams.name')} required autoFocus error={error} />
            <TextField name="quota" type="number" label={t('admin.teams.quota')} />
            <DialogActions>
              <Button onClick={() => setCreating(false)}>{t('common.cancel')}</Button>
              <Button type="submit" variant="filled">
                {t('admin.teams.create')}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      ) : null}
    </Page>
  )
}
