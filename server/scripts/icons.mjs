import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const root = dirname(require.resolve('@material-symbols/svg-300/package.json'))
const sourceDir = new URL('../resources/js', import.meta.url).pathname

const candidates = [
  'menu', 'search', 'close', 'apps', 'keyboard', 'arrow_back', 'arrow_forward', 'arrow_upward',
  'arrow_downward', 'arrow_drop_down', 'chevron_right', 'chevron_left', 'keyboard_arrow_down', 'keyboard_arrow_up',
  'more_vert', 'add', 'create_new_folder', 'upload_file', 'drive_folder_upload', 'folder',
  'folder_shared', 'hard_drive', 'group', 'schedule', 'star', 'delete', 'cloud', 'description',
  'image', 'movie', 'audio_file', 'picture_as_pdf', 'table_chart', 'slideshow', 'folder_zip',
  'code', 'article', 'draft', 'grid_view', 'view_list', 'check', 'check_circle', 'info', 'person_add',
  'share', 'link', 'download', 'drive_file_rename', 'drive_file_move', 'content_copy',
  'delete_forever', 'restore_from_trash', 'undo', 'history', 'lock', 'public', 'groups', 'person',
  'logout', 'dark_mode', 'light_mode', 'contrast', 'language', 'shield', 'admin_panel_settings',
  'key', 'mobile_3', 'computer', 'receipt_long', 'lock_person', 'passkey', 'devices', 'error', 'history_edu', 'fact_check', 'vpn_key', 'badge', 'security', 'verified_user', 'devices_other', 'laptop_mac', 'warning', 'cloud_upload', 'refresh', 'open_in_new', 'visibility',
  'visibility_off', 'edit', 'dashboard', 'manage_accounts', 'play_arrow', 'pause', 'volume_up',
  'cancel', 'person_off', 'group_add', 'password', 'inventory_2', 'tune', 'select_all',
  'find_in_page', 'folder_off', 'lock_reset', 'badge', 'help', 'storage', 'sync', 'folder_open',
  'cloud_done', 'cloud_off', 'wifi_off', 'drag_indicator', 'fullscreen', 'skip_next', 'skip_previous', 'home', 'settings', 'filter_list', 'expand_more', 'folder_special', 'view_sidebar', 'splitscreen', 'drive_folder_upload', 'check',
  'calendar_month', 'notifications', 'remove',
  'mic', 'mic_off', 'videocam', 'videocam_off', 'present_to_all', 'stop_screen_share', 'front_hand', 'call_end', 'video_call', 'speaker', 'headset_mic', 'event', 'send', 'chat',
  'title', 'format_list_bulleted', 'format_list_numbered', 'checklist', 'edit_note', 'toc', 'account_tree', 'label', 'alternate_email', 'print', 'comment', 'add_reaction',
  'apartment', 'archive', 'assignment', 'attach_file', 'bar_chart', 'bolt', 'bookmark', 'bug_report', 'cake', 'call', 'call_split', 'chat_bubble', 'check_box', 'check_box_outline_blank', 'cleaning_services', 'contacts', 'done_all', 'filter_alt', 'flag', 'history_toggle_off', 'inbox', 'indeterminate_check_box', 'keyboard_double_arrow_down', 'keyboard_double_arrow_up', 'list_alt', 'location_on', 'mail', 'merge', 'notes', 'open_in_full', 'photo_camera', 'query_stats', 'redo', 'repeat', 'rocket_launch', 'schema', 'sell', 'sort', 'speed', 'stacked_line_chart', 'stop', 'subdirectory_arrow_right', 'task', 'task_alt', 'timeline', 'today', 'trending_up', 'unfold_more', 'view_column', 'view_kanban', 'view_timeline', 'work', 'zoom_in', 'zoom_out',
]
const filledCandidates = ['star', 'folder', 'check_circle', 'cloud', 'delete', 'hard_drive', 'group', 'schedule', 'person', 'dashboard', 'groups', 'error', 'folder_shared', 'shield', 'storage', 'home', 'info', 'description', 'image', 'slideshow', 'table_chart', 'picture_as_pdf', 'movie', 'audio_file', 'folder_zip', 'article', 'draft', 'code', 'tune', 'lock', 'person_add', 'share', 'settings', 'help', 'edit', 'upload_file', 'create_new_folder', 'visibility', 'bookmark', 'flag']

const FEATURES = join(sourceDir, 'features')

function files(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return files(path)
    return /\.(ts|tsx)$/.test(path) && !/\.generated\.ts$|\.test\.tsx?$/.test(path) ? [path] : []
  })
}

function ownerOf(path) {
  const rest = path.startsWith(`${FEATURES}/`) ? path.slice(FEATURES.length + 1) : ''
  return rest ? rest.split('/')[0] : 'core'
}

const usedBy = new Map()
for (const path of files(sourceDir)) {
  const code = readFileSync(path, 'utf8')
  const owner = ownerOf(path)
  for (const name of new Set(candidates)) {
    if (code.includes(`'${name}'`) || code.includes(`"${name}"`)) usedBy.set(name, new Set([...(usedBy.get(name) ?? []), owner]))
  }
}

function setOf(name) {
  const owners = usedBy.get(name)
  if (!owners) return null
  return owners.size === 1 ? [...owners][0] : 'core'
}

function pathOf(file) {
  const match = readFileSync(file, 'utf8').match(/<path d="([^"]+)"/)
  if (!match) throw new Error(`no path in ${file}`)
  return match[1]
}

const names = [...new Set(candidates)].filter((name) => usedBy.has(name))
const filledNames = [...new Set(filledCandidates)].filter((name) => usedBy.has(name))
const sets = new Map()
for (const name of names) {
  const set = setOf(name)
  if (!sets.has(set)) sets.set(set, { icons: [], filled: [] })
  sets.get(set).icons.push(name)
}
for (const name of filledNames) sets.get(setOf(name)).filled.push(name)

function entries(list, suffix) {
  return list.map((name) => `  ${name}: '${pathOf(join(root, 'rounded', `${name}${suffix}.svg`))}',`)
}

const core = sets.get('core')
const union = names.map((name) => `'${name}'`).join(' | ')
const coreLines = ['export const ICONS = {', ...entries(core.icons, ''), '} as const', '', 'export const ICONS_FILLED = {', ...entries(core.filled, '-fill'), '} as const', '', `export type IconName = ${union}`, '']
writeFileSync(join(sourceDir, 'ui/icons.generated.ts'), coreLines.join('\n'))

for (const [set, { icons, filled }] of sets) {
  if (set === 'core') continue
  const lines = ["import { registerIcons } from '@/ui/Icon'", '', 'registerIcons(', '  {', ...entries(icons, '').map((line) => `  ${line}`), '  },', '  {', ...entries(filled, '-fill').map((line) => `  ${line}`), '  },', ')', '']
  writeFileSync(join(FEATURES, set, 'icons.generated.ts'), lines.join('\n'))
}
console.log([...sets].map(([set, { icons, filled }]) => `${set}: ${icons.length} icons, ${filled.length} filled`).join('\n'))
