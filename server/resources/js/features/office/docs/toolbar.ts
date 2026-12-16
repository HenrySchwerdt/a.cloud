import { buttons, commandButton, commandDropdown, commandOptions, divider, type ToolContext } from '../shell/toolBuild'
import type { ToolItem } from '../shell/types'
import { zoomLabel, zoomOptions } from '../shell/zoomOptions'

export type DocsView = { zoom: number; onZoom: (zoom: number) => void; fontSize: number; onFontSize: (size: number) => void }

export function docsToolbar(ctx: ToolContext, view: DocsView): ToolItem[] {
  const { t } = ctx
  return [
    ...buttons(ctx, 'undo', 'redo', 'print', 'spelling', 'paintFormat'),
    { kind: 'select', id: 'zoom', label: t('office.cmd.zoom'), value: zoomLabel(view.zoom), width: 76, options: zoomOptions(view.zoom, view.onZoom), editing: false },
    divider('d1'),
    { kind: 'select', id: 'style', label: t('office.cmd.paragraphStyle'), value: t('office.style.more'), width: 118, options: commandOptions(ctx, ['styleNormal', 'styleTitle', 'styleSubtitle', 'styleH1', 'styleH2', 'styleH3']) },
    divider('d2'),
    { kind: 'select', id: 'font', label: t('office.cmd.font'), value: 'Roboto', width: 108, options: [] },
    divider('d3'),
    { kind: 'stepper', id: 'size', label: t('office.cmd.fontSize'), value: view.fontSize, min: 1, max: 400, onChange: view.onFontSize },
    divider('d4'),
    ...buttons(ctx, 'bold', 'italic', 'underline', 'textColor', 'highlight'),
    divider('d5'),
    ...buttons(ctx, 'link', 'comment', 'image'),
    divider('d6'),
    ...commandDropdown(ctx, 'alignLeft', ['alignLeft', 'alignCenter', 'alignRight', 'alignJustify']),
    ...commandButton(ctx, 'lineSpacing'),
    ...commandDropdown(ctx, 'checklist', ['checklist']),
    ...commandDropdown(ctx, 'bullets', ['bullets']),
    ...commandDropdown(ctx, 'numbering', ['numbering']),
    ...buttons(ctx, 'indentLess', 'indentMore', 'clearFormat'),
  ]
}
