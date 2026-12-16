import { useT } from '@/i18n'
import { EmptyState } from '@/ui/EmptyState'
import type { ViewKind } from './viewState'

export function FilesEmpty({ view, query, canUpload }: { view: ViewKind; query: string; canUpload: boolean }) {
  const t = useT()
  switch (view) {
    case 'my':
      return <EmptyState illustration="folder" title={t('empty.folder.title')} body={canUpload ? t('empty.folder.body') : t('empty.folder.readonly')} />
    case 'shared':
      return <EmptyState illustration="shared" title={t('empty.shared.title')} body={t('empty.shared.body')} />
    case 'recent':
      return <EmptyState illustration="recent" title={t('empty.recent.title')} body={t('empty.recent.body')} />
    case 'starred':
      return <EmptyState illustration="star" title={t('empty.starred.title')} body={t('empty.starred.body')} />
    case 'trash':
      return <EmptyState illustration="trash" title={t('empty.trash.title')} body={t('empty.trash.body')} />
    case 'search':
      return <EmptyState illustration="search" title={t('empty.search.title', { q: query })} body={t('empty.search.body')} />
  }
}
