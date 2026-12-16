import { useT } from '@/i18n'
import { EmptyState } from '@/ui/EmptyState'
import type { ViewKind } from './viewState'
import { ClockIcon, FolderIcon, FolderSymlinkIcon, SearchIcon, StarIcon, Trash2Icon } from 'lucide-react'

export function FilesEmpty({ view, query, canUpload }: { view: ViewKind; query: string; canUpload: boolean }) {
  const t = useT()
  switch (view) {
    case 'my':
      return <EmptyState icon={FolderIcon} title={t('empty.folder.title')} body={canUpload ? t('empty.folder.body') : t('empty.folder.readonly')} />
    case 'shared':
      return <EmptyState icon={FolderSymlinkIcon} title={t('empty.shared.title')} body={t('empty.shared.body')} />
    case 'recent':
      return <EmptyState icon={ClockIcon} title={t('empty.recent.title')} body={t('empty.recent.body')} />
    case 'starred':
      return <EmptyState icon={StarIcon} title={t('empty.starred.title')} body={t('empty.starred.body')} />
    case 'trash':
      return <EmptyState icon={Trash2Icon} title={t('empty.trash.title')} body={t('empty.trash.body')} />
    case 'search':
      return <EmptyState icon={SearchIcon} title={t('empty.search.title', { q: query })} body={t('empty.search.body')} />
  }
}
