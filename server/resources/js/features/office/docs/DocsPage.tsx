import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import { useRef } from 'react'
import { useT } from '@/i18n'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { OfficeIcon } from '../icons/OfficeIcon'
import { Ruler, RULER_THICKNESS } from '../shell/Ruler'

export const PAGE = { width: 794, height: 1123, margin: 96 } as const

type Props = { zoom: number; showRulers: boolean; children: ReactNode }

export function DocsPage({ zoom: requested, showRulers: wantsRulers, children }: Props) {
  const t = useT()
  const phone = useIsPhone()
  const scroller = useRef<HTMLDivElement>(null)
  const area = useElementSize(scroller)
  const zoom = phone && area.width > 0 ? Math.min(requested, (area.width - 16) / PAGE.width) : requested
  const showRulers = wantsRulers && !phone
  const width = PAGE.width * zoom
  const height = PAGE.height * zoom
  const margin = PAGE.margin * zoom
  return (
    <Box sx={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', borderTop: '1px solid', borderColor: 'outlineVariant' }}>
      <IconButton
        aria-label={t('office.docs.outline')}
        sx={{ position: 'absolute', left: 36, top: showRulers ? 36 : 16, display: phone ? 'none' : undefined, zIndex: 2, width: 36, height: 36, bgcolor: 'surfaceContainerHigh', color: 'text.primary' }}
      >
        <OfficeIcon name="segment" size={20} />
      </IconButton>
      <Box ref={scroller} role="region" aria-label={t('office.docs.canvas')} sx={{ flex: 1, minHeight: 0, overflow: 'auto', scrollbarGutter: 'stable', bgcolor: 'background.default' }}>
        {showRulers ? (
          <Box sx={{ position: 'sticky', top: 0, zIndex: 1, display: 'flex', justifyContent: 'center', height: RULER_THICKNESS + 1, pl: '21px', bgcolor: 'background.default', borderBottom: '1px solid', borderColor: 'outlineVariant' }}>
            <Ruler orientation="horizontal" extent={width} zero={margin} zoom={zoom} marginStart={margin} marginEnd={width - margin} />
          </Box>
        ) : null}
        <Box sx={{ display: 'flex', minHeight: '100%' }}>
          {showRulers ? (
            <Box sx={{ position: 'sticky', left: 0, flex: 'none', alignSelf: 'flex-start', height: height + 32, bgcolor: 'background.paper', borderRight: '1px solid', borderColor: 'outlineVariant' }}>
              <Box sx={{ pt: 2 }}>
                <Ruler orientation="vertical" extent={height} zero={margin} zoom={zoom} marginStart={margin} marginEnd={height - margin} label={t('office.docs.ruler')} />
              </Box>
            </Box>
          ) : null}
          <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', pt: 2, pb: 4, minWidth: width + (phone ? 16 : 32) }}>
            <Box component="article" sx={{ width, minHeight: height, bgcolor: 'background.paper', border: '1px solid', borderColor: 'outlineVariant', boxSizing: 'border-box', px: `${margin}px`, py: `${margin}px`, fontSize: 11 * zoom * (96 / 72) }}>
              {children}
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
