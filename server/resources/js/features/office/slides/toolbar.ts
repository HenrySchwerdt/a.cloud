import { createElement } from 'react'
import type { MessageKey } from '@/i18n'
import { TablePicker } from './ui/TablePicker'
import * as actions from './engine/actions'
import * as arrange from './engine/arrangeActions'
import { insertTableOf } from './engine/tableActions'
import type { SlidesStore } from './engine/SlidesStore'
import type { SlidesState } from './engine/state'
import { layoutFor } from './handlers'
import { shapeOf, slideOf } from './model'
import { buttons, commandButton, divider, type ToolContext } from '../shell/toolBuild'
import type { ToolItem } from '../shell/types'
import { zoomLabel, zoomOptions } from '../shell/zoomOptions'

const WEIGHTS = [0.5, 1, 2, 3, 4.5, 6]
const DASHES = ['solid', 'dash', 'sysDot']
const DASH_LABELS: Record<string, MessageKey> = { solid: 'slides.dash.solid', dash: 'slides.dash.dash', sysDot: 'slides.dash.sysDot' }
const FONT_SIZES = [10, 12, 14, 18, 24, 28, 32, 36, 44, 60, 72]
const DEFAULT_SIZE = 18
const FONTS = ['Arial', 'Calibri', 'Roboto', 'Verdana', 'Georgia', 'Times New Roman', 'Courier New', 'Trebuchet MS']

function sizeOf(state: SlidesState): number {
  const live = state.editor?.size()
  if (live) return live
  const shape = shapeOf(slideOf(state.model, state.currentId), state.selection[0] ?? '')
  const run = shape?.kind === 'text' ? shape.text.paragraphs[0]?.runs.find((item) => item.kind === 'text') : undefined
  return run?.kind === 'text' && run.size ? run.size : DEFAULT_SIZE
}

export function slidesToolbar(ctx: ToolContext, store: SlidesStore, state: SlidesState, view: { zoom: number; onZoom: (zoom: number) => void }): ToolItem[] {
  const { t, commands } = ctx
  const layouts = ['layoutTitle', 'layoutContent', 'layoutTwo', 'layoutBlank'].flatMap((role) => {
    const id = layoutFor(state.model, role)
    const command = commands.get(role)
    return id && command ? [{ id: role, label: t(command.label), selected: slideOf(state.model, state.currentId)?.layoutId === id ? true : undefined, onSelect: command.run }] : []
  })
  const shapeOptions = ['shapeRect', 'shapeRound', 'shapeEllipse', 'shapeLine', 'shapeArrow'].flatMap((id) => {
    const command = commands.get(id)
    return command?.visible ? [{ id, label: t(command.label), icon: command.icon, onSelect: command.run }] : []
  })
  const size = sizeOf(state)
  return [
    ...buttons(ctx, 'undo', 'redo'),
    divider('d1'),
    ...commandButton(ctx, 'newSlide'),
    { kind: 'dropdown', id: 'layout', icon: 'view_agenda', label: t('slides.cmd.layout'), options: layouts, editing: true },
    divider('d2'),
    ...commandButton(ctx, 'textBox'),
    { kind: 'dropdown', id: 'shapes', icon: 'shapes', label: t('slides.menu.shape'), options: shapeOptions, editing: true },
    ...commandButton(ctx, 'image'),
    { kind: 'custom', id: 'table', width: 32, editing: true, render: () => createElement(TablePicker, { disabled: !state.writable, onInsert: (rows: number, columns: number) => insertTableOf(store, rows, columns, t('slides.table.label')) }) },
    divider('d3'),
    { kind: 'select', id: 'font', label: t('office.cmd.font'), value: FONTS[0] ?? '', width: 112, editing: true, options: FONTS.map((name) => ({ id: name, label: name, onSelect: () => actions.formatFont(store, name) })) },
    { kind: 'select', id: 'size', label: t('office.cmd.fontSize'), value: String(size), width: 56, editing: true, options: FONT_SIZES.map((value) => ({ id: String(value), label: String(value), selected: value === size ? true : undefined, onSelect: () => actions.formatSize(store, value) })) },
    ...buttons(ctx, 'bold', 'italic', 'underline'),
    { kind: 'color', id: 'textColor', icon: 'format_color_text', label: t('office.cmd.textColor'), value: null, resetLabel: t('office.color.reset'), editing: true, onPick: (color) => actions.formatColor(store, color) },
    divider('d4'),
    ...buttons(ctx, 'alignLeft', 'alignCenter', 'alignRight', 'slideBullets', 'link'),
    divider('d5'),
    { kind: 'color', id: 'fillColor', icon: 'format_color_fill', label: t('slides.fill'), value: null, resetLabel: t('office.color.none'), editing: true, onPick: (color) => actions.formatFill(store, color) },
    { kind: 'color', id: 'outlineColor', icon: 'border_outer', label: t('slides.outline'), value: null, resetLabel: t('office.color.none'), editing: true, onPick: (color) => actions.formatOutline(store, color) },
    { kind: 'dropdown', id: 'outlineWeight', icon: 'horizontal_rule', label: t('slides.outline.weight'), editing: true, options: [...WEIGHTS.map((points) => ({ id: `w${points}`, label: t('slides.weight.value', { points }), onSelect: () => arrange.outlineWidth(store, points) })), ...DASHES.map((dash) => ({ id: dash, label: t(DASH_LABELS[dash] ?? 'slides.dash.solid'), onSelect: () => arrange.outlineDash(store, dash === 'solid' ? null : dash) }))] },
    ...commandButton(ctx, 'shadow'),
    { kind: 'dropdown', id: 'arrange', icon: 'align_edge_left', label: t('slides.menu.arrange'), editing: true, options: ['shapeLeft', 'shapeCenter', 'shapeRight', 'shapeTop', 'shapeMiddle', 'shapeBottom', 'distributeH', 'distributeV', 'bringFront', 'bringForward', 'sendBackward', 'sendBack'].flatMap((id) => { const command = commands.get(id); return command?.visible ? [{ id, label: t(command.label), icon: command.icon, onSelect: command.run }] : [] }) },
    ...commandButton(ctx, 'background'),
    divider('d6'),
    ...commandButton(ctx, 'viewSorter', { editing: false }),
    { kind: 'select', id: 'zoom', label: t('office.cmd.zoom'), value: zoomLabel(view.zoom), width: 76, options: zoomOptions(view.zoom, view.onZoom), editing: false },
    ...commandButton(ctx, 'present', { editing: false }),
  ]
}
