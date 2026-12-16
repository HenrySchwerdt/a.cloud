import { buttons, commandButton, commandDropdown, divider, type ToolContext } from '../shell/toolBuild'
import type { ToolItem } from '../shell/types'
import { zoomLabel, zoomOptions } from '../shell/zoomOptions'

export type SheetsView = { zoom: number; onZoom: (zoom: number) => void; fontSize: number; onFontSize: (size: number) => void }

export function sheetsToolbar(ctx: ToolContext, view: SheetsView): ToolItem[] {
  const { t } = ctx
  return [
    ...buttons(ctx, 'undo', 'redo', 'print', 'paintFormat'),
    { kind: 'select', id: 'zoom', label: t('office.cmd.zoom'), value: zoomLabel(view.zoom), width: 76, options: zoomOptions(view.zoom, view.onZoom), editing: false },
    divider('d1'),
    ...buttons(ctx, 'currency', 'percent', 'decimalLess', 'decimalMore'),
    { kind: 'text', id: 'format', label: '123', onPress: () => undefined },
    divider('d2'),
    { kind: 'select', id: 'font', label: t('office.cmd.font'), value: 'Roboto', width: 86, options: [] },
    divider('d3'),
    { kind: 'stepper', id: 'size', label: t('office.cmd.fontSize'), value: view.fontSize, min: 1, max: 400, onChange: view.onFontSize },
    divider('d4'),
    ...buttons(ctx, 'bold', 'italic', 'strike', 'textColor'),
    divider('d5'),
    ...buttons(ctx, 'fillColor', 'borders'),
    ...commandDropdown(ctx, 'merge', ['merge', 'unmerge']),
    divider('d6'),
    ...commandDropdown(ctx, 'alignLeft', ['alignLeft', 'alignCenter', 'alignRight']),
    ...commandDropdown(ctx, 'valign', ['valign']),
    ...commandDropdown(ctx, 'wrap', ['wrap']),
    ...commandDropdown(ctx, 'rotate', ['rotate']),
    divider('d7'),
    ...buttons(ctx, 'link', 'comment', 'chart', 'filter'),
    ...commandButton(ctx, 'sum'),
  ]
}
