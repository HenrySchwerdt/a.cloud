import { useT } from '@/i18n'
import { PX_PER_PT } from './schema/units'
import { DragMarker } from './DragMarker'
import type { Indent } from './wire'
import type { PageSetup } from './wire'

const MIN_TEXT_WIDTH_PT = 72

const round = (value: number): number => Math.round(value * 2) / 2

type HorizontalProps = {
  page: PageSetup
  zoom: number
  indent: Indent
  onMargins: (margin: PageSetup['margin']) => void
  onIndent: (indent: Indent) => void
}

export function HorizontalMarkers({ page, zoom, indent, onMargins, onIndent }: HorizontalProps) {
  const t = useT()
  const scale = PX_PER_PT * zoom
  const { left, right } = page.margin
  const textWidth = page.width - left - right
  const leftIndent = indent.left ?? 0
  const rightIndent = indent.right ?? 0
  const firstOffset = indent.firstLine ?? -(indent.hanging ?? 0)
  const unit = (px: number) => `${round(px / scale)} pt`
  return (
    <>
      <DragMarker axis="x" shape="edge" label={t('office.docs.leftMargin')} valueText={unit(left * scale)} value={left * scale} min={0} max={(page.width - right - MIN_TEXT_WIDTH_PT) * scale} onCommit={(px) => onMargins({ ...page.margin, left: round(px / scale) })} />
      <DragMarker axis="x" shape="edge" label={t('office.docs.rightMargin')} valueText={unit((page.width - (page.width - right)) * scale)} value={(page.width - right) * scale} min={(left + MIN_TEXT_WIDTH_PT) * scale} max={page.width * scale} onCommit={(px) => onMargins({ ...page.margin, right: round(page.width - px / scale) })} />
      <DragMarker
        axis="x"
        shape="down"
        label={t('office.docs.firstIndent')}
        valueText={unit((left + leftIndent + firstOffset) * scale)}
        value={(left + leftIndent + firstOffset) * scale}
        min={0}
        max={(left + textWidth - rightIndent) * scale}
        onCommit={(px) => {
          const relative = round(px / scale - left - leftIndent)
          onIndent(relative >= 0 ? { ...indent, firstLine: relative, hanging: undefined } : { ...indent, firstLine: undefined, hanging: -relative })
        }}
      />
      <DragMarker
        axis="x"
        shape="up"
        label={t('office.docs.leftIndent')}
        valueText={unit((left + leftIndent) * scale)}
        value={(left + leftIndent) * scale}
        min={left * scale}
        max={(left + textWidth - MIN_TEXT_WIDTH_PT / 2) * scale}
        onCommit={(px) => onIndent({ ...indent, left: Math.max(0, round(px / scale - left)) })}
      />
      <DragMarker
        axis="x"
        shape="up"
        label={t('office.docs.rightIndent')}
        valueText={unit((page.width - right - rightIndent) * scale)}
        value={(page.width - right - rightIndent) * scale}
        min={(left + MIN_TEXT_WIDTH_PT / 2) * scale}
        max={(page.width - right) * scale}
        onCommit={(px) => onIndent({ ...indent, right: Math.max(0, round(page.width - right - px / scale)) })}
      />
    </>
  )
}

type VerticalProps = { page: PageSetup; zoom: number; onMargins: (margin: PageSetup['margin']) => void }

export function VerticalMarkers({ page, zoom, onMargins }: VerticalProps) {
  const t = useT()
  const scale = PX_PER_PT * zoom
  const { top, bottom } = page.margin
  return (
    <>
      <DragMarker axis="y" shape="edge" label={t('office.docs.topMargin')} valueText={`${round(top)} pt`} value={top * scale} min={0} max={(page.height - bottom - MIN_TEXT_WIDTH_PT) * scale} onCommit={(px) => onMargins({ ...page.margin, top: round(px / scale) })} />
      <DragMarker axis="y" shape="edge" label={t('office.docs.bottomMargin')} valueText={`${round(bottom)} pt`} value={(page.height - bottom) * scale} min={(top + MIN_TEXT_WIDTH_PT) * scale} max={page.height * scale} onCommit={(px) => onMargins({ ...page.margin, bottom: round(page.height - px / scale) })} />
    </>
  )
}
