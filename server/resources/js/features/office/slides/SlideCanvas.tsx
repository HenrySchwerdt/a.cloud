import { useRef } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { Ruler, RULER_THICKNESS } from '../shell/Ruler'
import { CM_PX } from '../shell/rulerGeometry'

export const SLIDE = { width: 960, height: 540 } as const
const SLIDE_CM = 25.4
const PADDING = 20

type Props = { zoom: number | null }

export function fitScale(area: { width: number; height: number }, zoom: number | null, rulers: boolean): number {
  if (zoom !== null) return zoom
  const ruler = rulers ? RULER_THICKNESS : 0
  const fit = Math.min((area.width - ruler - PADDING * 2) / SLIDE.width, (area.height - ruler - PADDING * 2) / SLIDE.height)
  return Math.max(0.1, fit)
}

function Placeholder({ top, height, size, color, text }: { top: number; height: number; size: number; color: string; text: string }) {
  return (
    <Box sx={{ position: 'absolute', left: '3.5%', width: '93%', top: `${top}%`, height: `${height}%`, border: '1px solid', borderColor: 'outlineVariant', display: 'flex', alignItems: top < 30 ? 'flex-end' : 'center', justifyContent: 'center', color, fontSize: size, fontFamily: 'Arial, Helvetica, sans-serif', lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden' }}>
      {text}
    </Box>
  )
}

export function SlideCanvas({ zoom }: Props) {
  const t = useT()
  const area = useRef<HTMLDivElement>(null)
  const size = useElementSize(area)
  const phone = useIsPhone()
  const scale = fitScale(size, zoom, !phone)
  const width = SLIDE.width * scale
  const height = SLIDE.height * scale
  const pxPerCm = (SLIDE.width * scale) / SLIDE_CM
  return (
    <Box ref={area} sx={{ flex: 1, minWidth: 0, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', m: 'auto', minWidth: 0 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          {phone ? null : (
            <Box sx={{ display: 'flex' }}>
              <Box sx={{ width: RULER_THICKNESS }} />
              <Ruler orientation="horizontal" extent={width} zero={0} zoom={pxPerCm / CM_PX} label={t('office.docs.ruler')} />
            </Box>
          )}
          <Box sx={{ display: 'flex', mt: phone ? 0 : '2px' }}>
            {phone ? null : <Ruler orientation="vertical" extent={height} zero={0} zoom={pxPerCm / CM_PX} label={t('office.docs.ruler')} />}
            <Box role="img" aria-label={t('office.slides.canvas')} sx={{ position: 'relative', width, height, bgcolor: 'background.paper', border: '1px solid', borderColor: 'outlineVariant', boxSizing: 'content-box', ml: 0, container: 'slide / size' }}>
              <Placeholder top={14.5} height={40} size={70 * scale} color="text.primary" text={t('office.slides.titlePlaceholder')} />
              <Placeholder top={55} height={15} size={37 * scale} color="text.secondary" text={t('office.slides.subtitlePlaceholder')} />
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
