import { Link } from '@inertiajs/react'
import type { FileEntry } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Icon } from '@/ui/Icon'
import { fileKind, KIND_ICON } from '@/ui/fileKind'

export function Continue({ entries }: { entries: FileEntry[] }) {
  const t = useT()
  const format = useFormat()
  return (
    <section aria-labelledby="home-continue">
      <h2 id="home-continue" className="mb-2 text-base font-semibold">
        {t('home.continue')}
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {entries.slice(0, 4).map((entry) => (
          <li key={entry.id}>
            <Link href={entry.isDir ? `/files/folders/${entry.id}` : `/files/folders/${entry.id}?open=${entry.id}`} className="block overflow-hidden rounded-md border border-border text-foreground no-underline outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40">
              <span className="relative grid h-20 place-items-center overflow-hidden bg-muted text-muted-foreground">
                {entry.hasThumbnail ? <img src={`/files/${entry.id}/thumbnail`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" /> : <Icon icon={KIND_ICON[fileKind(entry.mime, entry.name, entry.isDir)]} size={24} />}
              </span>
              <span className="block px-3 py-2">
                <span className="block truncate text-sm font-medium">{entry.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{format.modified(entry.modifiedAt)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {entries.length > 4 ? (
        <Link href="/files/recent" className="mt-3 inline-block text-sm text-primary hover:underline">
          {t('home.showAll')}
        </Link>
      ) : null}
    </section>
  )
}
