import { useRef, useSyncExternalStore, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import { useT } from '@/i18n'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { OfficeIcon } from '../icons/OfficeIcon'
import { Ruler, RULER_THICKNESS } from '../shell/Ruler'
import styles from './docs.module.css'
import type { DocsEngine } from './engine/DocsEngine'
import { setIndent } from './commands/paragraph'
import { HorizontalMarkers, VerticalMarkers } from './RulerMarkers'
import { PAGE_GAP_PX } from './pagination/geometry'
import { PX_PER_PT } from './schema/units'

type Props = { engine: DocsEngine; zoom: number; showRulers: boolean; onOutline: () => void; children?: ReactNode }

export function DocsPage({ engine, zoom: requested, showRulers: wantsRulers, onOutline, children }: Props) {
  const t = useT()
  const phone = useIsPhone()
  const scroller = useRef<HTMLDivElement>(null)
  const area = useElementSize(scroller)
  const page = useSyncExternalStore(engine.subscribe, engine.getPage, engine.getPage)
  const widthPx = page.width * PX_PER_PT
  const heightPx = page.height * PX_PER_PT
  const left = page.margin.left * PX_PER_PT
  const right = page.margin.right * PX_PER_PT
  const top = page.margin.top * PX_PER_PT
  const bottom = page.margin.bottom * PX_PER_PT
  const pages = useSyncExternalStore(engine.subscribe, engine.getPages, engine.getPages)
  const toolbar = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const zoom = phone && area.width > 0 ? Math.min(requested, (area.width - 16) / widthPx) : requested
  const showRulers = wantsRulers && !phone
  const stackHeight = pages * heightPx + (pages - 1) * PAGE_GAP_PX
  const width = widthPx * zoom
  const height = heightPx * zoom
  return (
    <Box sx={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', borderTop: '1px solid', borderColor: 'outlineVariant' }}>
      {children}
      <IconButton
        aria-label={t('office.docs.outline')}
        onClick={onOutline}
        sx={{ position: 'absolute', left: 36, top: showRulers ? 36 : 16, zIndex: 2, width: 36, height: 36, bgcolor: 'surfaceContainerHigh', color: 'text.primary', display: phone ? 'none' : undefined }}
      >
        <OfficeIcon name="segment" size={20} />
      </IconButton>
      <Box ref={scroller} role="region" aria-label={t('office.docs.canvas')} sx={{ flex: 1, minHeight: 0, overflow: 'auto', scrollbarGutter: 'stable', bgcolor: 'background.default' }}>
        {showRulers ? (
          <Box sx={{ position: 'sticky', top: 0, zIndex: 1, display: 'flex', justifyContent: 'center', height: RULER_THICKNESS + 1, pl: '21px', bgcolor: 'background.default', borderBottom: '1px solid', borderColor: 'outlineVariant' }}>
            <Ruler orientation="horizontal" extent={width} zero={left * zoom} zoom={zoom} marginStart={left * zoom} marginEnd={width - right * zoom}>
              <HorizontalMarkers page={page} zoom={zoom} indent={toolbar.indent} onMargins={(margin) => engine.setPage({ ...page, margin })} onIndent={(indent) => void engine.exec(setIndent(indent))} />
            </Ruler>
          </Box>
        ) : null}
        <Box sx={{ display: 'flex', minHeight: '100%' }}>
          {showRulers ? (
            <Box sx={{ position: 'sticky', left: 0, flex: 'none', alignSelf: 'flex-start', height: height + 32, bgcolor: 'background.paper', borderRight: '1px solid', borderColor: 'outlineVariant' }}>
              <Box sx={{ pt: 2 }}>
                <Ruler orientation="vertical" extent={height} zero={top * zoom} zoom={zoom} marginStart={top * zoom} marginEnd={height - bottom * zoom} label={t('office.docs.ruler')}>
                  <VerticalMarkers page={page} zoom={zoom} onMargins={(margin) => engine.setPage({ ...page, margin })} />
                </Ruler>
              </Box>
            </Box>
          ) : null}
          <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', pt: 2, pb: 4, minWidth: width + (phone ? 16 : 32) }}>
            <Box sx={{ width, height: stackHeight * zoom, flex: 'none', position: 'relative' }}>
              <Box sx={{ position: 'absolute', left: 0, top: 0, width: widthPx, height: stackHeight, transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
                {Array.from({ length: pages }, (_, index) => (
                  <Box key={index} aria-hidden sx={{ position: 'absolute', left: 0, top: index * (heightPx + PAGE_GAP_PX), width: widthPx, height: heightPx, bgcolor: 'background.paper', border: '1px solid', borderColor: 'outlineVariant', boxSizing: 'border-box' }} />
                ))}
                <Box component="article" sx={{ position: 'absolute', left, top, width: widthPx - left - right }}>
                  <Box ref={(element: HTMLElement | null) => engine.attach(element)} className={styles.surface} />
                </Box>
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
