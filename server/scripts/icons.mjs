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
]
const filledCandidates = ['star', 'folder', 'check_circle', 'cloud', 'delete', 'hard_drive', 'group', 'schedule', 'person', 'dashboard', 'groups', 'error', 'folder_shared', 'shield', 'storage', 'home', 'info', 'description', 'image', 'slideshow', 'table_chart', 'picture_as_pdf', 'movie', 'audio_file', 'folder_zip', 'article', 'draft', 'code', 'tune', 'lock', 'person_add', 'share', 'settings', 'help', 'edit', 'upload_file', 'create_new_folder', 'visibility']

function sources(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.(ts|tsx)$/.test(path) && !path.endsWith('icons.generated.ts') ? [readFileSync(path, 'utf8')] : []
  })
}

const code = sources(sourceDir).join('\n')
const used = (name) => code.includes(`'${name}'`) || code.includes(`"${name}"`)

function pathOf(file) {
  const match = readFileSync(file, 'utf8').match(/<path d="([^"]+)"/)
  if (!match) throw new Error(`no path in ${file}`)
  return match[1]
}

const keep = [...new Set(candidates)].filter(used)
const keepFilled = [...new Set(filledCandidates)].filter(used)
const lines = ['export const ICONS = {']
for (const name of keep) lines.push(`  ${name}: '${pathOf(join(root, 'rounded', `${name}.svg`))}',`)
lines.push('} as const', '', 'export const ICONS_FILLED = {')
for (const name of keepFilled) lines.push(`  ${name}: '${pathOf(join(root, 'rounded', `${name}-fill.svg`))}',`)
lines.push('} as const', '')
writeFileSync(join(sourceDir, 'ui/icons.generated.ts'), lines.join('\n'))
console.log(`${keep.length} icons, ${keepFilled.length} filled`)
