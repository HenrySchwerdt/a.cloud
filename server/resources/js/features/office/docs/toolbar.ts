import { setHighlight } from './commands/marks'
import { setTextStyle } from './commands/textStyle'
import { STYLE_CHOICES } from './commands/styles'
import { buttons, commandButton, commandDropdown, commandOptions, divider, type ToolContext } from '../shell/toolBuild'
import type { ToolItem, ToolOption } from '../shell/types'
import { zoomLabel, zoomOptions } from '../shell/zoomOptions'
import type { DocsEngine } from './engine/DocsEngine'
import type { ToolbarState } from './engine/toolbarState'
import { FONT_CHOICES } from './schema/fonts'
import { clampZoom, type UiAction, type UiState } from './uiState'
import type { Dispatch } from 'react'

function fontOptions(engine: DocsEngine, current: string): ToolOption[] {
  const names = FONT_CHOICES.includes(current) ? FONT_CHOICES : [current, ...FONT_CHOICES]
  return names.map((name) => ({ id: name, label: name, selected: name === current ? true : undefined, onSelect: () => void engine.exec(setTextStyle({ fontFamily: name })) }))
}

export function docsToolbar(ctx: ToolContext, engine: DocsEngine, state: ToolbarState, ui: UiState, dispatch: Dispatch<UiAction>): ToolItem[] {
  const { t } = ctx
  const styleLabel = (id: string): string => STYLE_CHOICES.find(({ style }) => style.id === id)?.command ?? ''
  const currentCommand = styleLabel(state.style.id)
  const styleName = ctx.commands.get(currentCommand)?.label
  const styleValue = styleName ? t(styleName) : (engine.resolver.styleNamed(state.style.id)?.name ?? state.style.id)
  return [
    ...buttons(ctx, 'undo', 'redo', 'print', 'spelling', 'paintFormat'),
    { kind: 'select', id: 'zoom', label: t('office.cmd.zoom'), value: zoomLabel(ui.zoom), width: 76, options: zoomOptions(ui.zoom, (zoom) => dispatch({ type: 'zoom', zoom: clampZoom(zoom) })), editing: false },
    divider('d1'),
    { kind: 'select', id: 'style', label: t('office.cmd.paragraphStyle'), value: styleValue, width: 118, options: commandOptions(ctx, STYLE_CHOICES.map(({ command }) => command)) },
    divider('d2'),
    { kind: 'select', id: 'font', label: t('office.cmd.font'), value: state.fontFamily, width: 108, options: fontOptions(engine, state.fontFamily) },
    divider('d3'),
    { kind: 'stepper', id: 'size', label: t('office.cmd.fontSize'), value: state.fontSize, min: 1, max: 400, onChange: (size) => void engine.exec(setTextStyle({ fontSize: size })) },
    divider('d4'),
    ...buttons(ctx, 'bold', 'italic', 'underline'),
    { kind: 'color', id: 'textColor', icon: 'format_color_text', label: t('office.cmd.textColor'), value: state.color, resetLabel: t('office.color.reset'), onPick: (color) => void engine.exec(setTextStyle({ color })) },
    { kind: 'color', id: 'highlight', icon: 'format_ink_highlighter', label: t('office.cmd.highlight'), value: state.highlight, resetLabel: t('office.color.none'), onPick: (color) => void engine.exec(setHighlight(color)) },
    divider('d5'),
    ...buttons(ctx, 'link', 'comment', 'image'),
    divider('d6'),
    ...commandDropdown(ctx, 'alignLeft', ['alignLeft', 'alignCenter', 'alignRight', 'alignJustify']),
    ...commandDropdown(ctx, 'lineSpacing', ['spacingSingle', 'spacing115', 'spacing15', 'spacingDouble']),
    ...commandButton(ctx, 'checklist'),
    ...commandButton(ctx, 'bullets'),
    ...commandButton(ctx, 'numbering'),
    ...buttons(ctx, 'indentLess', 'indentMore', 'clearFormat'),
  ]
}
