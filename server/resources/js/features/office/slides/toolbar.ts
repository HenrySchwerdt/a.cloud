import { buttons, commandDropdown, divider, type ToolContext } from '../shell/toolBuild'
import type { ToolItem } from '../shell/types'
import { zoomLabel, zoomOptions } from '../shell/zoomOptions'

export type SlidesView = { zoom: number | null; onZoom: (zoom: number | null) => void }

export function slidesToolbar(ctx: ToolContext, view: SlidesView): ToolItem[] {
  const { t, commands } = ctx
  const text = (id: string, label: string): ToolItem => ({ kind: 'text', id, label, disabled: !(commands.get(id)?.enabled ?? false), onPress: commands.get(id)?.run ?? (() => undefined) })
  return [
    ...commandDropdown(ctx, 'slideNew', ['slideNew']),
    divider('d1'),
    ...buttons(ctx, 'undo', 'redo', 'print', 'paintFormat'),
    { kind: 'select', id: 'zoom', label: t('office.cmd.zoom'), value: view.zoom === null ? t('office.zoom.fit') : zoomLabel(view.zoom), width: 96, options: [{ id: 'fit', label: t('office.zoom.fit'), selected: view.zoom === null ? true : undefined, onSelect: () => view.onZoom(null) }, ...zoomOptions(view.zoom ?? 1, view.onZoom)], editing: false },
    divider('d2'),
    ...buttons(ctx, 'select', 'textbox', 'shape'),
    ...commandDropdown(ctx, 'line', ['line']),
    divider('d3'),
    ...buttons(ctx, 'comment'),
    divider('d4'),
    text('slideBackground', t('office.cmd.slideBackground')),
    divider('d5'),
    text('slideLayout', t('office.cmd.slideLayout')),
    divider('d6'),
    text('slideTheme', t('office.cmd.slideTheme')),
    divider('d7'),
    text('slideTransition', t('office.cmd.slideTransition')),
  ]
}
