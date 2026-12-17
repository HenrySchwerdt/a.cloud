import { useRef, useSyncExternalStore, type CSSProperties, type Dispatch, type ReactNode } from 'react'
import { ToolbarButton } from '@/ui/kit'
import { useT } from '@/i18n'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { cn } from '@/ui/shadcn/utils'
import { OfficeIcon } from '../icons/OfficeIcon'
import { Ruler, RULER_THICKNESS } from '../shell/Ruler'
import styles from './docs.module.css'
import type { DocsEngine } from './engine/DocsEngine'
import { setIndent } from './commands/paragraph'
import { HorizontalMarkers, VerticalMarkers } from './RulerMarkers'
import { TableControls } from './table/TableControls'
import { ImageControls } from './image/ImageControls'
import type { HfTarget, UiAction } from './uiState'
import { PageBands } from './PageBands'
import type { MenuEntry } from '@/ui/Menu'
import { ContextMenu } from '@/ui/Menu'
import { PAGE_GAP_PX } from './pagination/geometry'
import { PX_PER_PT } from './schema/units'

type Props = { engine: DocsEngine; readOnly: boolean; zoom: number; showRulers: boolean; onOutline: () => void; dispatch: Dispatch<UiAction>; contextEntries: readonly MenuEntry[]; hf: HfTarget | null; children?: ReactNode }

type Vars = CSSProperties & Record<`--${string}`, string | number>

export function DocsPage({ engine, readOnly, zoom: requested, showRulers: wantsRulers, onOutline, dispatch, contextEntries, hf, children }: Props) {
  const t = useT()
  const phone = useIsPhone()
  const scroller = useRef<HTMLDivElement>(null)
  const area = useElementSize(scroller)
  const page = useSyncExternalStore(engine.subscribe, engine.getPage, engine.getPage)
  const widthPx = page.width * PX_PER_PT
  const heightPx = page.height * PX_PER_PT
  const left = page.margin.left * PX_PER_PT
  const right = page.margin.right * PX_PER_PT
  const effective = useSyncExternalStore(engine.subscribe, engine.getEffectivePage, engine.getEffectivePage)
  const top = effective.margin.top * PX_PER_PT
  const bottom = effective.margin.bottom * PX_PER_PT
  const pages = useSyncExternalStore(engine.subscribe, engine.getPages, engine.getPages)
  const toolbar = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const zoom = phone && area.width > 0 ? Math.min(requested, (area.width - 16) / widthPx) : requested
  const showRulers = wantsRulers && !phone
  const stackHeight = pages * heightPx + (pages - 1) * PAGE_GAP_PX
  const width = widthPx * zoom
  const height = heightPx * zoom
  const stackVars: Vars = {
    '--screen-width': `${width}px`,
    '--screen-height': `${stackHeight * zoom}px`,
    '--screen-gap': `${PAGE_GAP_PX}px`,
    '--print-width': `${widthPx}px`,
    '--print-height': `${pages * heightPx}px`,
    '--stack-height': `${stackHeight}px`,
    '--zoom': zoom,
  }
  return (
    <div className="relative flex min-h-0 flex-1 flex-col border-t border-border print:block print:h-auto print:border-0">
      <div className="print:hidden">{children}</div>
      {phone ? null : (
        <div className={cn('absolute left-9 z-2 rounded-md border border-border bg-background print:hidden', showRulers ? 'top-9' : 'top-4')}>
          <ToolbarButton icon={<OfficeIcon name="segment" size={18} />} label={t('office.docs.outline')} onClick={onOutline} />
        </div>
      )}
      <div ref={scroller} role="region" aria-label={t('office.docs.canvas')} className={cn(styles.scroller, 'min-h-0 flex-1 overflow-auto bg-muted print:h-auto print:overflow-visible print:bg-white')}>
        {showRulers ? (
          <div className="sticky top-0 z-1 flex justify-center border-b border-border bg-muted print:hidden" style={{ height: RULER_THICKNESS + 1, paddingLeft: RULER_THICKNESS + 3 }}>
            <Ruler orientation="horizontal" extent={width} zero={left * zoom} zoom={zoom} marginStart={left * zoom} marginEnd={width - right * zoom}>
              <HorizontalMarkers page={page} zoom={zoom} indent={toolbar.indent} onMargins={(margin) => engine.setPage({ ...page, margin })} onIndent={(indent) => void engine.exec(setIndent(indent))} />
            </Ruler>
          </div>
        ) : null}
        <div className="flex min-h-full print:block">
          {showRulers ? (
            <div className="sticky left-0 flex-none self-start border-r border-border bg-background print:hidden" style={{ height: height + 32 }}>
              <div className="pt-4">
                <Ruler orientation="vertical" extent={height} zero={top * zoom} zoom={zoom} marginStart={top * zoom} marginEnd={height - bottom * zoom} label={t('office.docs.ruler')}>
                  <VerticalMarkers page={page} zoom={zoom} onMargins={(margin) => engine.setPage({ ...page, margin })} />
                </Ruler>
              </div>
            </div>
          ) : null}
          <div className="flex flex-1 justify-center pt-4 pb-8 print:block print:min-w-0 print:p-0" style={{ minWidth: width + (phone ? 16 : 32) }}>
            <div className={styles.stack} style={stackVars}>
              <div className={styles.scaler}>
                {Array.from({ length: pages }, (_, index) => (
                  <div key={index} role="presentation" className="absolute left-0 box-border border border-input bg-white print:border-0" style={{ top: `calc(${index} * (${heightPx}px + var(--page-gap)))`, width: widthPx, height: heightPx }}>
                    <PageBands engine={engine} index={index} total={pages} editable={!phone && !readOnly} hf={hf} dispatch={dispatch} />
                  </div>
                ))}
                <ContextMenu entries={contextEntries} disabled={contextEntries.length === 0}>
                  <article className="absolute" style={{ left, top, width: widthPx - left - right }}>
                    <div ref={(element: HTMLElement | null) => engine.attach(element)} className={styles.surface} />
                    <div className="print:hidden">
                      <TableControls engine={engine} zoom={zoom} />
                      <ImageControls engine={engine} zoom={zoom} dispatch={dispatch} />
                    </div>
                  </article>
                </ContextMenu>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
