import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import Box from '@mui/material/Box'
import type { FileEntry } from '@/types/api'
import { useNearEnd } from '@/ui/hooks/useNearEnd'
import { useT } from '@/i18n'
import { ContextMenu, type MenuEntry } from '@/ui/Menu'
import { beginEntryDrag, endEntryDrag, useDropTarget } from '@/ui/hooks/dnd'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useIsCoarsePointer } from '@/ui/hooks/useMediaQuery'
import { useMarquee } from '@/ui/hooks/useMarquee'
import { EntryTable, HEADER_HEIGHT, ROW_HEIGHT, ROW_HEIGHT_COMPACT } from './EntryTable'
import { EntryTiles } from './EntryTiles'
import type { EntryBinding } from './binding'
import { isNavKey, nextIndex } from './gridNav'
import { indicesInRect, normalizeRect } from './marquee'
import type { Selection, SelectionEvent } from './selection'
import { buildLayout, nextTileIndex, rowOfIndex, tileMetrics, tilesInRect } from './tiles'
import type { SortKey, Sorting, ViewKind } from './viewState'
import styles from './browser.module.css'

type Props = {
  entries: readonly FileEntry[]
  layout: 'list' | 'grid'
  view: ViewKind
  sorting: Sorting
  selection: Selection
  canDropFiles: boolean
  canDropEntries: boolean
  label: string
  empty: ReactNode
  menu: MenuEntry[]
  onSort: (key: SortKey) => void
  onSelection: (event: SelectionEvent) => void
  onOpen: (entry: FileEntry) => void
  onShortcut: (event: KeyboardEvent) => void
  onFilesDropped: (transfer: DataTransfer, folder: FileEntry | null) => void
  onEntriesDropped: (ids: readonly number[], folder: FileEntry) => void
  entryMenu: (entry: FileEntry) => MenuEntry[]
  hasMore: boolean
  onMore: () => void
}

export function BrowserSurface(props: Props) {
  const { entries, layout, selection, onSelection, onOpen } = props
  const t = useT()
  const scrollRef = useRef<HTMLDivElement>(null)
  const size = useElementSize(scrollRef)
  const coarse = useIsCoarsePointer()
  const isGrid = layout === 'grid'
  const folders = entries.filter((entry) => entry.isDir).length
  const tiles = buildLayout(folders, entries.length - folders, tileMetrics(size.width))
  const compact = size.width > 0 && size.width < 520
  const rowHeight = compact ? ROW_HEIGHT_COMPACT : ROW_HEIGHT
  const virtualizer = useVirtualizer({
    count: isGrid ? tiles.rows.length : entries.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) => (isGrid ? (tiles.rows[index]?.height ?? 0) : rowHeight),
    overscan: isGrid ? 4 : 10,
    paddingStart: isGrid || compact ? 0 : HEADER_HEIGHT,
    scrollPaddingStart: isGrid || compact ? 0 : HEADER_HEIGHT,
  })
  virtualizer.shouldAdjustScrollPositionOnItemSizeChange = () => false
  const ordered = entries.map((entry) => entry.id)
  const focusIndex = selection.focus === null ? -1 : ordered.indexOf(selection.focus)
  const columns = isGrid ? tiles.metrics.columns : 1

  const marquee = useMarquee({
    onChange: (box) => {
      const rect = normalizeRect(box.from.x, box.from.y, box.to.x, box.to.y)
      const hits = isGrid ? tilesInRect(tiles, rect) : indicesInRect(rect, { count: entries.length, columns: 1, itemWidth: size.width, itemHeight: rowHeight, gap: 0, paddingLeft: 0, paddingTop: HEADER_HEIGHT })
      onSelection({ type: 'marquee', ids: hits.map((index) => ordered[index] ?? 0), base: null })
    },
    onEnd: () => undefined,
    onClear: () => onSelection({ type: 'clear' }),
  })

  const pageSize = Math.max(1, Math.floor(size.height / (isGrid ? tiles.metrics.cardHeight + tiles.metrics.gap : rowHeight)))
  const moveTo = (next: number, event: KeyboardEvent) => {
    const target = entries[next]
    if (!target) return
    onSelection({ type: 'move', id: target.id, ordered, mode: event.shiftKey ? 'extend' : event.ctrlKey || event.metaKey ? 'focus' : 'select' })
    const row = isGrid ? rowOfIndex(tiles, next) : next
    if (row >= 0) virtualizer.scrollToIndex(row, { align: 'auto' })
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (isNavKey(event.key)) {
      event.preventDefault()
      event.stopPropagation()
      const next = isGrid ? nextTileIndex(focusIndex, event.key, folders, entries.length - folders, columns, pageSize) : nextIndex(focusIndex, event.key, entries.length, 1, pageSize)
      moveTo(next, event)
      return
    }
    if (event.key === ' ' && selection.focus !== null) {
      event.preventDefault()
      event.stopPropagation()
      onSelection({ type: 'click', id: selection.focus, ordered, modifiers: { shift: false, toggle: true } })
      return
    }
    props.onShortcut(event)
  }

  const bind = (entry: FileEntry): EntryBinding => ({
    onClick: (event) => {
      if (coarse) {
        onOpen(entry)
        return
      }
      onSelection({ type: 'click', id: entry.id, ordered, modifiers: { shift: event.shiftKey, toggle: event.metaKey || event.ctrlKey } })
    },
    onDoubleClick: () => onOpen(entry),
    onContextMenu: () => onSelection({ type: 'contextTarget', id: entry.id }),
    onDragStart: (event) => {
      const ids = selection.ids.has(entry.id) ? [...selection.ids] : [entry.id]
      beginEntryDrag(event, ids, t.plural('files.dragLabel', ids.length))
    },
    onDragEnd: endEntryDrag,
    onDropEntries: (ids) => props.onEntriesDropped(ids, entry),
    onDropFiles: (transfer) => props.onFilesDropped(transfer, entry),
    menu: () => props.entryMenu(entry),
    draggable: props.canDropEntries,
    canDrop: props.canDropEntries || props.canDropFiles,
  })

  const surfaceDrop = useDropTarget({ enabled: props.canDropFiles, onFiles: (transfer) => props.onFilesDropped(transfer, null) })
  const marqueeRect = !isGrid && marquee.box ? normalizeRect(marquee.box.from.x, marquee.box.from.y, marquee.box.to.x, marquee.box.to.y) : null
  const visible = new Set(virtualizer.getVirtualItems().map((item) => item.index))
  const lastRow = virtualizer.getVirtualItems().at(-1)?.index ?? -1
  useNearEnd(props.hasMore && lastRow >= virtualizer.options.count - 12, props.onMore, entries.length)

  return (
    <ContextMenu entries={props.menu} disabled={entries.length === 0}>
      <div
        ref={scrollRef}
        className={`${styles.surface} ${styles.scrolling} scroll-thin`}
        data-drop={surfaceDrop.isOver || undefined}
        {...marquee.handlers}
        {...surfaceDrop.bind}
      >
        {entries.length === 0 ? (
          <div className={styles.empty}>{props.empty}</div>
        ) : isGrid ? (
          <div
            role="grid"
            aria-label={props.label}
            aria-multiselectable="true"
            aria-activedescendant={selection.focus === null ? undefined : `entry-${selection.focus}`}
            tabIndex={0}
            className={styles.grid}
            onKeyDown={onKeyDown}
          >
            <EntryTiles entries={entries} layout={tiles} visible={visible} selection={selection.ids} focus={selection.focus} bind={bind} marquee={marquee.box} />
          </div>
        ) : (
          <div className={styles.list} onKeyDown={onKeyDown}>
            {size.width > 0 ? <EntryTable entries={entries} items={virtualizer.getVirtualItems()} total={virtualizer.getTotalSize()} sorting={props.sorting} selection={selection} width={size.width} label={props.label} bind={bind} onSort={props.onSort} /> : null}
            {marqueeRect ? <Box sx={{ position: 'absolute', left: 0, top: 0, border: '1px solid', borderColor: 'primary.main', backgroundColor: 'primary.main', opacity: 0.16, pointerEvents: 'none', transform: `translate(${marqueeRect.left}px, ${marqueeRect.top}px)`, width: marqueeRect.right - marqueeRect.left, height: marqueeRect.bottom - marqueeRect.top }} /> : null}
          </div>
        )}
      </div>
    </ContextMenu>
  )
}
