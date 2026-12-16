import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const root = dirname(require.resolve('@material-symbols/svg-400/package.json'))
const target = new URL('../resources/js/ui/icons.generated.ts', import.meta.url).pathname

const names = [
  'menu', 'search', 'close', 'apps', 'arrow_back', 'arrow_upward', 'arrow_downward', 'arrow_drop_down',
  'chevron_right', 'chevron_left', 'keyboard_arrow_down', 'keyboard_arrow_up', 'more_vert', 'add', 'create_new_folder', 'upload_file',
  'drive_folder_upload', 'folder', 'folder_shared', 'hard_drive', 'group', 'schedule', 'star', 'delete',
  'cloud', 'description', 'image', 'movie', 'audio_file', 'picture_as_pdf', 'table_chart', 'slideshow',
  'folder_zip', 'code', 'article', 'draft', 'grid_view', 'view_list', 'check', 'check_circle',
  'info', 'person_add', 'share', 'link', 'download', 'drive_file_rename', 'drive_file_move', 'content_copy',
  'delete_forever', 'restore_from_trash', 'lock', 'public', 'groups', 'person', 'logout', 'dark_mode',
  'light_mode', 'contrast', 'language', 'shield', 'key', 'mobile_3', 'computer', 'receipt_long',
  'lock_person', 'passkey', 'devices', 'error', 'security', 'warning', 'refresh', 'open_in_new',
  'edit', 'dashboard', 'manage_accounts', 'cancel', 'group_add', 'password', 'lock_reset', 'storage',
  'sync', 'home', 'settings', 'calendar_month',
]

const filled = [
  'star', 'folder', 'check_circle', 'cloud', 'delete', 'hard_drive', 'group', 'schedule',
  'person', 'dashboard', 'groups', 'error', 'folder_shared', 'shield', 'storage', 'home',
  'info', 'description', 'image', 'slideshow', 'table_chart', 'picture_as_pdf', 'movie', 'audio_file',
  'folder_zip', 'article', 'draft', 'code', 'lock', 'person_add', 'share', 'settings',
  'edit', 'upload_file', 'create_new_folder',
]

function pathOf(file) {
  const match = readFileSync(file, 'utf8').match(/<path d="([^"]+)"/)
  if (!match) throw new Error(`no path in ${file}`)
  return match[1]
}

const lines = names.map((name) => `  ${name}: '${pathOf(join(root, 'rounded', `${name}.svg`))}',`)
const filledLines = filled.map((name) => `  ${name}: '${pathOf(join(root, 'rounded', `${name}-fill.svg`))}',`)
writeFileSync(target, `export const ICONS = {\n${lines.join('\n')}\n} as const\n\nexport const ICONS_FILLED = {\n${filledLines.join('\n')}\n} as const\n`)
console.log(`${names.length} icons, ${filled.length} filled`)
