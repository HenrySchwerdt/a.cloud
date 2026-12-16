import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { URL } from 'node:url'

const require = createRequire(import.meta.url)
const root = join(dirname(require.resolve('@material-symbols/svg-300/package.json')), 'outlined')

const names = [
  'star', 'drive_file_move', 'cloud_done', 'cloud_off', 'sync', 'history', 'comment', 'lock', 'arrow_drop_down',
  'search', 'undo', 'redo', 'print', 'spellcheck', 'format_paint', 'add', 'remove', 'edit', 'visibility', 'rate_review',
  'format_bold', 'format_italic', 'format_underlined', 'strikethrough_s', 'format_color_text', 'format_ink_highlighter',
  'link', 'add_comment', 'image', 'format_align_left', 'format_align_center', 'format_align_right', 'format_align_justify',
  'format_line_spacing', 'checklist', 'format_list_bulleted', 'format_list_numbered', 'format_indent_decrease',
  'format_indent_increase', 'format_clear', 'keyboard_arrow_up', 'more_vert', 'segment', 'close', 'check', 'menu',
  'euro', 'percent', 'decimal_decrease', 'decimal_increase', '123', 'format_color_fill', 'border_all', 'cell_merge',
  'vertical_align_bottom', 'wrap_text', 'text_rotation_none', 'insert_chart', 'filter_alt', 'functions', 'table_chart',
  'arrow_selector_tool', 'text_fields', 'shapes', 'diagonal_line', 'zoom_in', 'present_to_all', 'grid_view',
  'chevron_left', 'chevron_right', 'fullscreen', 'help', 'keyboard', 'wallpaper', 'rotate_right', 'view_agenda',
  'add_row_above', 'add_row_below', 'add_column_left', 'add_column_right', 'delete', 'table_rows', 'view_column', 'vertical_align_top',
  'vertical_align_center', 'palette', 'border_outer', 'insert_page_break', 'horizontal_rule', 'subscript', 'superscript', 'content_cut',
  'content_copy', 'content_paste', 'select_all', 'find_replace', 'view_headline', 'table_view', 'grid_on', 'add_circle', 'text_increase', 'title',
  'check_box', 'format_strikethrough', 'splitscreen', 'more_horiz', 'delete_forever', 'format_list_bulleted_add', 'download', 'call_split', 'format_size', 'crop_portrait', 'crop_3_2', 'calendar_today', 'special_character',
]

const pathOf = (file) => {
  const match = readFileSync(file, 'utf8').match(/<path d="([^"]+)"/)
  if (!match) throw new Error(`no path in ${file}`)
  return match[1]
}

const lines = ['export const OFFICE_ICONS = {']
for (const name of names) lines.push(`  '${name}': '${pathOf(join(root, `${name}.svg`))}',`)
lines.push('} as const', '', 'export const OFFICE_ICONS_FILLED = {')
for (const name of ['star', 'comment', 'lock']) lines.push(`  '${name}': '${pathOf(join(root, `${name}-fill.svg`))}',`)
lines.push('} as const', '')
writeFileSync(new URL('./officeIcons.generated.ts', import.meta.url), lines.join('\n'))
