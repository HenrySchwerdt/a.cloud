import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { EntryTile } from './EntryTile'
import type { EntryBinding } from './binding'
import type { Selection } from './selection'

type Props = {
  entries: readonly FileEntry[]
  folders: number
  selection: Selection
  label: string
  bind: (entry: FileEntry) => EntryBinding
}

const GRID = 'grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-4 @6xl:grid-cols-5 @7xl:grid-cols-6'

export function EntryTiles({ entries, folders, selection, label, bind }: Props) {
  const t = useT()
  const section = (title: string, from: number, to: number) =>
    to > from ? (
      <section role="row" className="mb-4">
        <h2 role="columnheader" className="mb-2 h-6 text-xs font-medium text-muted-foreground">
          {title}
        </h2>
        <div role="presentation" className={GRID}>
          {entries.slice(from, to).map((entry, offset) => (
            <EntryTile key={entry.id} entry={entry} index={from + offset} selected={selection.ids.has(entry.id)} active={selection.focus === entry.id} binding={bind(entry)} />
          ))}
        </div>
      </section>
    ) : null
  return (
    <div role="grid" aria-label={label} aria-multiselectable="true" aria-activedescendant={selection.focus === null ? undefined : `entry-${selection.focus}`} tabIndex={0} className="@container min-h-full p-4 outline-none">
      {section(t('files.section.folders'), 0, folders)}
      {section(t('files.section.files'), folders, entries.length)}
    </div>
  )
}
