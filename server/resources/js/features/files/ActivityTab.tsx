import type { FileActivity, FileEntry } from '@/types/api'
import { call } from '@/http/client'
import { useFormat, useT, type MessageKey } from '@/i18n'
import { Skeleton } from '@/ui/Skeleton'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'

type Loaded = { events: FileActivity[] } | { failed: true } | null

const SENTENCES: Record<string, MessageKey> = {
  created: 'details.activity.created',
  updated: 'details.activity.updated',
  renamed: 'details.activity.renamed',
  moved: 'details.activity.moved',
  trashed: 'details.activity.trashed',
  restored: 'details.activity.restored',
  shared: 'details.activity.shared',
  unshared: 'details.activity.unshared',
  commented: 'details.activity.commented',
}

function load(key: string): Promise<Loaded> {
  return call<FileActivity[]>('get', `/files/${key}/activity`).then(
    (events) => ({ events }),
    () => ({ failed: true }),
  )
}

export function ActivityTab({ entry }: { entry: FileEntry }) {
  const t = useT()
  const format = useFormat()
  const loaded = useAsyncResult<Loaded>(String(entry.id), load, null, 0)
  if (loaded === null) return <Skeleton height={64} />
  if ('failed' in loaded) return <p role="alert" className="text-sm text-muted-foreground">{t('details.activity.failed')}</p>
  if (loaded.events.length === 0) return <p className="text-sm text-muted-foreground">{t('details.activity.none')}</p>
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {loaded.events.map((event) => {
        const sentence = SENTENCES[event.kind]
        return (
          <li key={event.id} className="text-sm">
            <p>
              <span className="font-medium">{event.actor ?? t('details.comments.deletedUser')}</span>{' '}
              {sentence ? t(sentence, { detail: event.detail ?? '' }) : event.kind}
            </p>
            <p className="text-xs text-muted-foreground">{format.dateTime(event.createdAt)}</p>
          </li>
        )
      })}
    </ul>
  )
}
