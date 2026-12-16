import { setHighlight } from './commands/marks'
import { setTextStyle } from './commands/textStyle'
import { buttons, commandButton, commandDropdown, divider, type ToolContext } from '../shell/toolBuild'
import type { ToolItem } from '../shell/types'
import { zoomLabel, zoomOptions } from '../shell/zoomOptions'
import type { DocsEngine } from './engine/DocsEngine'
import type { ToolbarState } from './engine/toolbarState'
import { AlignPicker } from './AlignPicker'
import { FontPicker } from './FontPicker'
import { FontSizeStepper } from './FontSizeStepper'
import { ListPicker } from './ListPicker'
import { StylePicker } from './StylePicker'
import { clampZoom, type UiAction, type UiState } from './uiState'
import type { Dispatch } from 'react'

export function docsToolbar(ctx: ToolContext, engine: DocsEngine, state: ToolbarState, ui: UiState, dispatch: Dispatch<UiAction>): ToolItem[] {
  const { t } = ctx
  return [
    ...buttons(ctx, 'undo', 'redo', 'print', 'spelling', 'paintFormat'),
    { kind: 'select', id: 'zoom', label: t('office.cmd.zoom'), value: zoomLabel(ui.zoom), width: 76, options: zoomOptions(ui.zoom, (zoom) => dispatch({ type: 'zoom', zoom: clampZoom(zoom) })), editing: false },
    divider('d1'),
    { kind: 'custom', id: 'style', width: 118, render: () => <StylePicker engine={engine} commands={ctx.commands} width={118} /> },
    divider('d2'),
    { kind: 'custom', id: 'font', width: 108, render: () => <FontPicker engine={engine} width={108} /> },
    divider('d3'),
    { kind: 'custom', id: 'size', width: 116, render: () => <FontSizeStepper value={state.fontSize} min={1} max={400} onChange={(size) => void engine.exec(setTextStyle({ fontSize: size }))} /> },
    divider('d4'),
    ...buttons(ctx, 'bold', 'italic', 'underline'),
    { kind: 'color', id: 'textColor', icon: 'format_color_text', label: t('office.cmd.textColor'), value: state.color, resetLabel: t('office.color.reset'), onPick: (color) => void engine.exec(setTextStyle({ color })) },
    { kind: 'color', id: 'highlight', icon: 'format_ink_highlighter', label: t('office.cmd.highlight'), value: state.highlight, resetLabel: t('office.color.none'), onPick: (color) => void engine.exec(setHighlight(color)) },
    divider('d5'),
    ...buttons(ctx, 'link', 'comment', 'image'),
    divider('d6'),
    { kind: 'custom', id: 'align', width: 44, render: () => <AlignPicker engine={engine} commands={ctx.commands} /> },
    ...commandDropdown(ctx, 'lineSpacing', ['spacingSingle', 'spacing115', 'spacing15', 'spacingDouble']),
    ...commandButton(ctx, 'checklist'),
    { kind: 'custom', id: 'bullets', width: 52, render: () => <ListPicker engine={engine} commands={ctx.commands} kind="bullets" /> },
    { kind: 'custom', id: 'numbering', width: 52, render: () => <ListPicker engine={engine} commands={ctx.commands} kind="numbering" /> },
    ...buttons(ctx, 'indentLess', 'indentMore', 'clearFormat'),
  ]
}
