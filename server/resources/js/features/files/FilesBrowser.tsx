import { Suspense, lazy, useReducer } from 'react'
import { router, usePage } from '@inertiajs/react'
import type { Crumb, FileEntry } from '@/types/api'
import { urls } from '@/http/url'
import { useT } from '@/i18n'
import { useLocale } from '@/i18n/locale'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useNowSeconds } from '@/ui/hooks/useNowSeconds'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { useStoredValue, writeStored } from '@/ui/hooks/useStoredValue'
import { collectDropped, uploads } from '@/features/upload'
import { Viewer } from '@/features/viewer'
import { ShareDialog } from '@/features/share'
import { BrowserSurface } from './BrowserSurface'
import { Breadcrumbs } from './Breadcrumbs'
import { FilesEmpty } from './EmptyViews'
import { FilterChips } from './FilterChips'
import { SelectionBar } from './SelectionBar'
import { Toolbar } from './Toolbar'
import { perform, shortcut, type CommandContext } from './browserCommands'
import { noDialog, reduceDialog } from './dialogState'
import { availableActions } from './entryActions'
import { applyFilters, isFiltering } from './filters'
import { buildMenu } from './entryMenu'
import { moveEntries } from './fileVisits'
import { emptySelection, prune, reduceSelection } from './selection'
import { usePagedList } from './usePagedList'
import { sortEntries } from './sorting'
import { nextSorting, parseParams, sortingFrom, withParams, type ViewKind, type ViewParams } from './viewState'
import styles from './browser-page.module.css'
import { SearchIcon } from 'lucide-react'

export type BrowserSource = {
  view: ViewKind
  entries: readonly FileEntry[]
  folder: FileEntry | null
  crumbs: readonly Crumb[]
  query: string
  next?: string | null
}

const LAYOUT_KEY = 'acloud.layout'
const FileDialogs = lazy(() => import('./FileDialogs'))
const DetailsPanel = lazy(() => import('./DetailsPanel').then((module) => ({ default: module.DetailsPanel })))

export function FilesBrowser({ source }: { source: BrowserSource }) {
  const t = useT()
  const locale = useLocale()
  const page = usePage()
  const { view, folder, crumbs } = source
  const parentId = folder?.id ?? null
  const params = parseParams(page.url)
  const sorting = sortingFrom(view, params)
  const layout = useStoredValue(LAYOUT_KEY, 'list') === 'grid' ? 'grid' : 'list'
  const now = useNowSeconds()
  const paged = usePagedList({ parentId, firstPage: source.entries, firstNext: source.next ?? null, sorting })
  const { filters, busy, next } = paged
  const entries = parentId === null ? sortEntries(applyFilters(source.entries, filters, now), sorting, locale) : paged.entries
  const allEntries = source.entries
  const ordered = entries.map((entry) => entry.id)
  const [rawSelection, dispatchSelection] = useReducer(reduceSelection, emptySelection)
  const [dialog, dispatchDialog] = useReducer(reduceDialog, noDialog)
  const selection = prune(rawSelection, new Set(ordered))
  const selected = entries.filter((entry) => selection.ids.has(entry.id))
  const detailsEntry = selected.length === 1 ? selected[0] : selected.length === 0 ? folder : null
  const canUpload = parentId !== null && folder?.canEdit !== false

  const selectEverything = () => void paged.selectEverything().then((ids) => dispatchSelection({ type: 'selectAll', ordered: ids }))

  const setParams = (changes: Partial<Record<keyof ViewParams, string | number | null>>, push = false) => {
    const url = withParams(page.url, changes)
    if (push) router.push({ url, preserveScroll: true, preserveState: true })
    else router.replace({ url, preserveScroll: true, preserveState: true })
  }

  const context: CommandContext = {
    view,
    parentId,
    selected,
    allIds: ordered,
    openDialog: (next) => dispatchDialog({ type: 'open', dialog: next }),
    setParams,
    selectAll: (ids) => (next === null ? dispatchSelection({ type: 'selectAll', ordered: ids }) : selectEverything()),
    clear: () => dispatchSelection({ type: 'clear' }),
  }
  const actionContext = { view, inFolder: parentId !== null }
  const menuFor = (target: readonly FileEntry[]) =>
    buildMenu(availableActions(target, actionContext), t, (action) => perform(context, action, target))

  useHotkeys((event) => {
    if (event.key === '?' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault()
      context.openDialog({ kind: 'shortcuts' })
    }
  })

  const dropFiles = (transfer: DataTransfer, target: FileEntry | null) => {
    const destination = target?.id ?? parentId
    if (destination === null) return
    void collectDropped(transfer).then((files) => uploads.add(files, destination))
  }
  const dropEntries = (ids: readonly number[], target: { id: number; name: string }) => {
    const moving = source.entries.filter((entry) => ids.includes(entry.id) && entry.id !== target.id)
    if (moving.length > 0 && parentId !== null) moveEntries(moving, parentId, target.id, target.name)
  }

  const viewerItems = entries.filter((entry) => !entry.isDir)
  const title = t(`nav.title.${view}`)
  const lead = crumbs.length > 0 ? (
    <Breadcrumbs
      crumbs={crumbs}
      rootLabel={t('nav.myFiles')}
      currentMenu={folder ? menuFor([folder]).filter((entry) => entry.kind === 'separator' || entry.id === 'share' || entry.id === 'details') : []}
      onDropEntries={(ids, id) => dropEntries(ids, { id, name: crumbs.find((crumb) => crumb.id === id)?.name ?? '' })}
    />
  ) : (
    <Typography variant="h6" component="h1" noWrap>
      {view === 'search' ? t('nav.title.searchFor', { q: source.query }) : title}
    </Typography>
  )
  const selectionBar = (
    <SelectionBar
      count={selected.length}
      actions={availableActions(selected, actionContext)}
      onClear={() => dispatchSelection({ type: 'clear' })}
      onRun={(action) => perform(context, action, selected)}
      overflow={menuFor(selected)}
    />
  )
  const showChips = source.entries.length > 0 && view !== 'trash'

  return (
    <div className={styles.page}>
      <div className={styles.main}>
        <Toolbar
          lead={lead}
          layout={layout}
          onLayout={(next) => writeStored(LAYOUT_KEY, next)}
          sorting={sorting}
          onSort={(key) => {
            const changed = nextSorting(sorting, key)
            paged.changeSorting(changed)
            setParams({ sort: changed.key, dir: changed.dir })
          }}
          panelOpen={params.panel !== undefined}
          onTogglePanel={() => setParams({ panel: params.panel ? null : 'details' })}
          extra={
            view === 'trash' && entries.length > 0 ? (
              <Button variant="outlined" compact onClick={() => context.openDialog({ kind: 'emptyTrash' })}>
                {t('files.emptyTrash.title')}
              </Button>
            ) : null
          }
        />
        {selected.length > 0 ? (
          <Box sx={{ px: 2, pb: 1.5, flex: 'none' }}>{selectionBar}</Box>
        ) : showChips ? (
          <FilterChips entries={allEntries} filters={filters} onChange={paged.changeFilters} />
        ) : null}
        <BrowserSurface
          entries={entries}
          layout={layout}
          view={view}
          sorting={sorting}
          selection={selection}
          canDropFiles={canUpload}
          canDropEntries={parentId !== null && view !== 'trash'}
          label={title}
          empty={busy ? null : isFiltering(filters) ? <EmptyState icon={SearchIcon} title={t('files.filter.none')} /> : <FilesEmpty view={view} query={source.query} canUpload={canUpload} />}
          menu={menuFor(selected.length > 0 ? selected : [])}
          onSort={(key) => {
            const changed = nextSorting(sorting, key)
            paged.changeSorting(changed)
            setParams({ sort: changed.key, dir: changed.dir })
          }}
          onSelection={dispatchSelection}
          onOpen={(entry) => perform(context, 'open', [entry])}
          onShortcut={(event) => shortcut(context, event)}
          onFilesDropped={dropFiles}
          onEntriesDropped={(ids, target) => dropEntries(ids, target)}
          entryMenu={(entry) => menuFor(selection.ids.has(entry.id) ? selected : [entry])}
          hasMore={next !== null && !busy}
          onMore={paged.loadMore}
        />
      </div>
      {params.panel && detailsEntry ? (
        <Suspense fallback={null}>
          <DetailsPanel
          key={detailsEntry.id}
          entry={detailsEntry}
          tab={params.panel}
          onTab={(tab) => setParams({ panel: tab })}
          onClose={() => setParams({ panel: null })}
          onShare={(entry) => context.openDialog({ kind: 'share', entry })}
          />
        </Suspense>
      ) : null}
      <Suspense fallback={null}>
        {params.open ? (
          <Viewer
            items={viewerItems}
            openId={params.open}
            contentUrl={(id) => urls.content(id)}
            downloadUrl={(id) => urls.content(id, true)}
            onNavigate={(id) => setParams({ open: id })}
            onClose={() => setParams({ open: null })}
            onShare={(id) => {
              const entry = source.entries.find((candidate) => candidate.id === id)
              if (entry) context.openDialog({ kind: 'share', entry })
            }}
          />
        ) : null}
        {dialog.kind === 'share' ? <ShareDialog entry={dialog.entry} onClose={() => dispatchDialog({ type: 'close' })} /> : null}
      </Suspense>
      <Suspense fallback={null}>
        <FileDialogs dialog={dialog} parentId={parentId} onClose={() => dispatchDialog({ type: 'close' })} />
      </Suspense>
    </div>
  )
}
