import { Button, IconButton } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { useContactsT } from '../messages'
import { DownloadIcon, MergeIcon, TagIcon, Trash2Icon, XIcon } from 'lucide-react'

type Props = {
  count: number
  total: number
  labelEntries: MenuEntry[]
  canMerge: boolean
  canWrite: boolean
  onClear: () => void
  onSelectAll: () => void
  onExport: () => void
  onMerge: () => void
  onDelete: () => void
}

export function SelectionBar({ count, total, labelEntries, canMerge, canWrite, onClear, onSelectAll, onExport, onMerge, onDelete }: Props) {
  const t = useContactsT()
  return (
    <div role="toolbar" aria-label={t('con.selection.bar')} className="sticky top-0 z-10 flex h-toolbar shrink-0 items-center gap-2 border-b border-border bg-selected px-6">
      <IconButton small icon={XIcon} label={t('con.selection.clear')} onClick={onClear} />
      <h1 className="text-base font-semibold" aria-live="polite">
        {t.plural('con.selection.count', count)}
      </h1>
      {count < total ? (
        <Button variant="text" compact onClick={onSelectAll}>
          {t('con.selection.all', { n: total })}
        </Button>
      ) : null}
      <div className="ml-auto flex items-center gap-1">
        {canWrite ? <Menu align="end" trigger={<Button variant="outlined" icon={TagIcon}>{t('con.labels.manage')}</Button>} entries={labelEntries} /> : null}
        {canMerge ? <Button variant="outlined" icon={MergeIcon} onClick={onMerge}>{t('con.merge.selected')}</Button> : null}
        <Button variant="outlined" icon={DownloadIcon} onClick={onExport}>{t('con.export.selected')}</Button>
        {canWrite ? <Button variant="outlined" icon={Trash2Icon} onClick={onDelete}>{t('con.delete')}</Button> : null}
      </div>
    </div>
  )
}
