import { Link } from '@inertiajs/react'
import type { SearchFacets, SearchKind } from '@/types/api'
import { useT } from '@/i18n'
import { cn } from '@/ui/shadcn/utils'
import { KIND_LABEL } from './kinds'

type Props = { facets: SearchFacets; kinds: readonly SearchKind[]; hrefFor: (kinds: readonly SearchKind[]) => string }

const rowClass = 'flex h-row items-center justify-between gap-2 rounded-sm px-2 text-sm text-foreground no-underline outline-none hover:bg-sidebar focus-visible:bg-accent'

export function Facets({ facets, kinds, hrefFor }: Props) {
  const t = useT()
  const dateLabel = (label: string) => (label === 'day' || label === 'week' || label === 'month' || label === 'year' ? t(`search.page.date.${label}`) : label)
  return (
    <aside aria-label={t('search.page.filters')} className="flex w-full shrink-0 flex-col gap-4 md:w-56">
      <section aria-label={t('search.page.types')}>
        <h2 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{t('search.page.types')}</h2>
        <Link href={hrefFor([])} aria-current={kinds.length === 0 ? 'true' : undefined} className={cn(rowClass, 'aria-[current=true]:bg-selected')}>
          {t('search.page.all')}
        </Link>
        {facets.kinds.map((entry) => (
          <Link key={entry.kind} href={hrefFor([entry.kind])} aria-current={kinds.includes(entry.kind) ? 'true' : undefined} className={cn(rowClass, 'aria-[current=true]:bg-selected')}>
            <span className="truncate">{t(KIND_LABEL[entry.kind])}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{entry.count}</span>
          </Link>
        ))}
      </section>
      {facets.people.length > 0 ? (
        <section aria-label={t('search.page.people')}>
          <h2 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{t('search.page.people')}</h2>
          {facets.people.map((person) => (
            <div key={person.id} className="flex h-row items-center justify-between gap-2 px-2 text-sm">
              <span className="truncate">{person.name}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{person.count}</span>
            </div>
          ))}
        </section>
      ) : null}
      {facets.dates.length > 0 ? (
        <section aria-label={t('search.page.dates')}>
          <h2 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{t('search.page.dates')}</h2>
          {facets.dates.map((date) => (
            <div key={date.label} className="flex h-row items-center justify-between gap-2 px-2 text-sm">
              <span className="truncate">{dateLabel(date.label)}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{date.count}</span>
            </div>
          ))}
        </section>
      ) : null}
    </aside>
  )
}
