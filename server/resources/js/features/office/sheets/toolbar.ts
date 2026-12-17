import type { SheetStore } from './engine/SheetStore'
import { example, PRESETS, activePreset } from './engine/formats'
import { applyStyle, activeStyle } from './engine/formatOps'
import { insertAggregate, type Aggregate } from './engine/aggregate'
import { buttons, commandButton, divider, type ToolContext } from '../shell/toolBuild'
import type { ToolItem } from '../shell/types'
import { zoomLabel, zoomOptions } from '../shell/zoomOptions'

const FONTS = ['Arial', 'Calibri', 'Roboto', 'Verdana', 'Georgia', 'Times New Roman', 'Courier New', 'Trebuchet MS', 'Comic Sans MS']
const AGGREGATES: readonly Aggregate[] = ['SUM', 'AVERAGE', 'COUNT', 'MAX', 'MIN']
const DEFAULT_FONT = 'Arial'
const DEFAULT_SIZE = 10

export function sheetsToolbar(ctx: ToolContext, store: SheetStore, view: { zoom: number; onZoom: (zoom: number) => void; onCustomFormat: () => void }): ToolItem[] {
  const style = activeStyle(store)
  const { locale } = store.state
  const { t } = ctx
  return [
    ...buttons(ctx, 'undo', 'redo', 'print', 'paintFormat'),
    { kind: 'select', id: 'zoom', label: t('office.cmd.zoom'), value: zoomLabel(view.zoom), width: 76, options: zoomOptions(view.zoom, view.onZoom), editing: false },
    divider('d1'),
    ...buttons(ctx, 'currency', 'percent', 'decimalLess', 'decimalMore'),
    {
      kind: 'dropdown', id: 'numberFormat', icon: '123', label: t('office.cmd.moreFormats'), editing: true,
      options: PRESETS.map((preset) => ({ id: preset.id, label: `${t(preset.label)}   ${example(preset, locale)}`, selected: activePreset(style.numFmt, locale) === preset.id ? true : undefined, onSelect: () => applyStyle(store, { numFmt: preset.code(locale) }) })).concat([{ id: 'custom', label: t('sheets.fmt.custom'), selected: activePreset(style.numFmt, locale) === 'custom' ? true : undefined, onSelect: view.onCustomFormat }]),
    },
    divider('d2'),
    { kind: 'select', id: 'font', label: t('office.cmd.font'), value: style.font?.name ?? DEFAULT_FONT, width: 112, editing: true, options: FONTS.map((name) => ({ id: name, label: name, selected: name === (style.font?.name ?? DEFAULT_FONT) ? true : undefined, onSelect: () => applyStyle(store, { font: { name } }) })) },
    divider('d3'),
    { kind: 'stepper', id: 'size', label: t('office.cmd.fontSize'), value: style.font?.size ?? DEFAULT_SIZE, min: 1, max: 400, editing: true, onChange: (size) => applyStyle(store, { font: { size } }) },
    divider('d4'),
    ...buttons(ctx, 'bold', 'italic', 'strike'),
    { kind: 'color', id: 'textColor', icon: 'format_color_text', label: t('office.cmd.textColor'), value: style.font?.color ?? null, resetLabel: t('office.color.reset'), editing: true, onPick: (color) => applyStyle(store, { font: { color } }) },
    divider('d5'),
    { kind: 'color', id: 'fillColor', icon: 'format_color_fill', label: t('office.cmd.fillColor'), value: style.fill, resetLabel: t('office.color.none'), editing: true, onPick: (color) => applyStyle(store, { fill: color }) },
    divider('d6'),
    ...buttons(ctx, 'alignLeft', 'alignCenter', 'alignRight'),
    ...commandButton(ctx, 'wrap'),
    divider('d7'),
    ...buttons(ctx, 'link', 'comment', 'chart', 'filter'),
    {
      kind: 'dropdown', id: 'sumMenu', icon: 'functions', label: t('office.cmd.sum'), editing: true,
      options: AGGREGATES.map((fn) => ({ id: fn, label: fn, onSelect: () => insertAggregate(store, fn) })),
    },
  ]
}
