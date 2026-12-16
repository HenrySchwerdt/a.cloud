import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import acloud from './eslint/acloud-plugin.js'

const HOOKS_DIR = 'resources/js/ui/hooks/**'
const TIMER_FILE = 'resources/js/ui/timers.ts'

const EFFECT_MESSAGE =
  'Effects are only allowed in resources/js/ui/hooks, in small named hooks that sync with a browser API. Use page props, compute during render, act in the event handler, or reset with `key`.'
const TIMER_MESSAGE =
  'Timers live in resources/js/ui/timers.ts only. The cause is usually a state or layout problem: use CSS transitions, transitionend or React state.'
const DOM_MESSAGE =
  'Direct browser access belongs in resources/js/ui/hooks or resources/js/http. Wrap it in a hook there and use the hook.'
const HTTP_MESSAGE = 'Network access belongs in resources/js/http. Use Inertia visits, useHttp, or the helpers exported from http.'

const effectNames = 'useEffect|useLayoutEffect|useInsertionEffect'
const effectSelectors = [
  { selector: `CallExpression[callee.name=/^(${effectNames})$/]`, message: EFFECT_MESSAGE },
  { selector: `CallExpression[callee.property.name=/^(${effectNames})$/]`, message: EFFECT_MESSAGE },
]
const memoSelectors = ['useMemo', 'useCallback'].map((name) => ({
  selector: `CallExpression[callee.name='${name}']`,
  message: `${name} is banned: the React Compiler memoizes automatically. Write plain code.`,
}))
const domSelectors = ['querySelector', 'querySelectorAll', 'getElementById', 'getElementsByClassName'].map((name) => ({
  selector: `CallExpression[callee.property.name='${name}']`,
  message: DOM_MESSAGE,
}))

const timerGlobals = ['setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback', 'queueMicrotask'].map((name) => ({
  name,
  message: TIMER_MESSAGE,
}))
const domGlobals = ['document', 'window', 'localStorage', 'sessionStorage', 'navigator', 'matchMedia', 'location', 'history', 'getComputedStyle'].map(
  (name) => ({ name, message: DOM_MESSAGE }),
)
const RAW_COMPONENTS = {
  button: 'Button, IconButton, ListItemButton or ButtonBase from @mui/material',
  input: 'TextField, InputBase, Checkbox, Switch or Radio from @mui/material',
  select: 'Select, NativeSelect or TextField with select from @mui/material',
  textarea: 'TextField with multiline from @mui/material',
  dialog: 'Dialog from @mui/material',
}
const rawSelectors = Object.entries(RAW_COMPONENTS).map(([name, use]) => ({
  selector: `JSXOpeningElement[name.name='${name}']`,
  message: `Do not write a raw <${name}>. Use ${use}.`,
}))
const httpGlobals = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) => ({ name, message: HTTP_MESSAGE }))

const ROUTER_BANS = ['@tanstack/react-router', '@tanstack/react-query', '@tanstack/router-core', 'react-router', 'react-router-dom', 'swr'].map((name) => ({
  name,
  message: 'No client router or query library. Pages get props from Inertia; changes are Inertia visits.',
}))

const MUI_BANNED = ['Button', 'IconButton', 'ButtonBase', 'Menu', 'MenuItem', 'Popover', 'Dialog', 'Tooltip', 'Select', 'TextField', 'InputBase', 'ToggleButton', 'ToggleButtonGroup', 'Chip', 'Switch']
const UI_MESSAGE = 'Use the component system in @/ui (Button, IconButton, Menu, Dialog, Fields and @/ui/kit). Direct Material UI controls are only allowed in resources/js/ui.'
const UI_BANS = [
  ...MUI_BANNED.map((name) => ({ name: `@mui/material/${name}`, message: UI_MESSAGE })),
  { name: '@mui/material', importNames: MUI_BANNED, message: UI_MESSAGE },
]

function patterns(extra) {
  return [
    { group: ['axios', 'axios/*'], message: HTTP_MESSAGE },
    ...extra,
  ]
}

const upward = { group: ['../../*', '../../../*'], message: 'Do not climb out of your feature folder. Import other features through their index.ts with @/features/<name>.' }
const deepFeature = {
  group: ['@/features/*/*', '@/features/*/**', '!@/features/*/light'],
  message: 'Import another feature only through its light.ts (@/features/<name>/light) or, where listed in BARREL_EDGES, its index.ts.',
}
const BARREL_EDGES = {
  account: ['security', 'sso'],
  audit: ['admin'],
  auth: ['sso'],
  calendar: ['share'],
  contacts: ['share'],
  files: ['share', 'upload', 'viewer'],
  office: ['share'],
  projects: ['richtext'],
  public: ['viewer'],
  richtext: ['office'],
  security: ['account'],
  sessions: ['account'],
  sso: ['account', 'admin'],
  wiki: ['richtext'],
}
const barrelRegex = (allowed) => `^@/features/${allowed.length ? `(?!(${allowed.join('|')})$)` : ''}[a-z]+$`
const barrelBan = (allowed) => ({
  regex: barrelRegex(allowed),
  message: 'A feature index.ts pulls in all its screens. Import the light.ts of another feature, or add the edge to BARREL_EDGES in eslint.config.js with the reason it must load the whole feature.',
})
const noBarrelsInShell = {
  regex: barrelRegex(['shell', 'upload']),
  message: 'apps and layouts load on every page. Import the light.ts of a feature, or lazy-load its index.ts with import().',
}
const noPages = { group: ['@/pages/*', '@/pages/**', '@/layouts/*'], message: 'Features, ui, i18n and http never import pages or layouts. Dependencies point downwards.' }
const noFeatures = { group: ['@/features/*', '@/features/**'], message: 'ui, i18n and http never import features. Dependencies point downwards.' }
const noUi = { group: ['@/ui/*', '@/ui/**'], message: 'http and i18n must not import ui components.' }

const base = {
  rules: {
    'no-restricted-syntax': ['error', ...effectSelectors, ...memoSelectors, ...domSelectors],
    'no-restricted-globals': ['error', ...timerGlobals, ...domGlobals, ...httpGlobals],
    'no-restricted-imports': ['error', { paths: ROUTER_BANS, patterns: patterns([deepFeature]) }],
  },
}

export default tseslint.config(
  { ignores: ['node_modules/**', 'public/**', 'target/**', 'gallery-dist/**', 'resources/js/types/api.ts', 'resources/js/ui/icons.generated.ts', 'eslint/fixtures/**', 'scripts/*.mjs'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['resources/**/*.{ts,tsx}', 'scripts/**/*.ts', '*.ts', 'eslint/**/*.ts'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { acloud },
    rules: {
      'acloud/no-comments': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'max-lines': ['error', { max: 300, skipBlankLines: true }],
    },
  },
  {
    files: ['eslint/*.js', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
    plugins: { acloud },
    rules: { 'acloud/no-comments': 'error' },
  },
  {
    files: ['resources/js/**/*.{ts,tsx}', 'eslint/fixtures/**/*.ts'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/set-state-in-effect': 'error',
      'react-hooks/incompatible-library': 'off',
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: false }],
      'acloud/state-discipline': 'error',
      ...base.rules,
    },
  },
  {
    files: ['resources/js/features/**/*.tsx', 'resources/js/pages/**/*.tsx', 'resources/js/layouts/**/*.tsx', 'resources/js/apps/**/*.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...effectSelectors, ...memoSelectors, ...domSelectors, ...rawSelectors] },
  },
  {
    files: ['resources/js/features/**', 'resources/js/pages/**', 'resources/js/layouts/**', 'resources/js/apps/**'],
    rules: { 'no-restricted-imports': ['error', { paths: [...ROUTER_BANS, ...UI_BANS], patterns: patterns([deepFeature, upward]) }] },
  },
  {
    files: ['resources/js/features/**'],
    rules: { 'no-restricted-imports': ['error', { paths: [...ROUTER_BANS, ...UI_BANS], patterns: patterns([deepFeature, upward, noPages, barrelBan([])]) }] },
  },
  ...Object.entries(BARREL_EDGES).map(([name, allowed]) => ({
    files: [`resources/js/features/${name}/**`],
    rules: { 'no-restricted-imports': ['error', { paths: [...ROUTER_BANS, ...UI_BANS], patterns: patterns([deepFeature, upward, noPages, barrelBan(allowed)]) }] },
  })),
  {
    files: ['resources/js/apps/**', 'resources/js/layouts/**'],
    rules: { 'no-restricted-imports': ['error', { paths: [...ROUTER_BANS, ...UI_BANS], patterns: patterns([deepFeature, upward, noBarrelsInShell]) }] },
  },
  {
    files: ['resources/js/ui/**', 'resources/js/http/**'],
    rules: { 'no-restricted-imports': ['error', { paths: ROUTER_BANS, patterns: patterns([noFeatures, noPages, noUi]) }] },
  },
  {
    files: ['resources/js/ui/**'],
    rules: { 'no-restricted-imports': ['error', { paths: ROUTER_BANS, patterns: patterns([noFeatures, noPages, { group: ['@/i18n', '@/i18n/*', '@/http', '@/http/*'], message: 'ui is the bottom layer and imports nothing of ours above it.' }]) }] },
  },
  {
    files: ['resources/js/i18n/**'],
    rules: { 'no-restricted-imports': ['error', { paths: ROUTER_BANS, patterns: patterns([noFeatures, noPages]) }] },
  },
  {
    files: [HOOKS_DIR],
    rules: {
      'no-restricted-syntax': ['error', ...memoSelectors],
      'no-restricted-globals': ['error', ...timerGlobals, ...httpGlobals],
      'acloud/state-discipline': ['error', { allowParamState: true }],
    },
  },
  {
    files: ['resources/js/http/**'],
    rules: {
      'no-restricted-syntax': ['error', ...effectSelectors, ...memoSelectors],
      'no-restricted-globals': ['error', ...timerGlobals],
    },
  },
  {
    files: [TIMER_FILE],
    rules: { 'no-restricted-globals': ['error', ...domGlobals, ...httpGlobals] },
  },
  {
    files: ['resources/js/**/*.test.ts', 'resources/js/test-utils.ts', 'eslint/*.test.ts'],
    rules: { 'no-restricted-globals': 'off', 'no-restricted-syntax': 'off', 'max-lines': 'off' },
  },
  {
    files: ['resources/mock/**', 'resources/e2e/**', 'scripts/**', '*.ts', 'eslint/**/*.ts'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-syntax': 'off',
      'no-restricted-imports': 'off',
      'max-lines': ['error', { max: 300, skipBlankLines: true }],
      'acloud/state-discipline': 'off',
    },
  },
)
