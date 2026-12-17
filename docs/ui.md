# Interface

The web interface is built on shadcn/ui (Radix primitives, Tailwind 4, lucide-react), the stack of Laravel's React starter kit. Its style is Linear/Notion: neutral surfaces, thin dividers, colour only as a signal, dense controls.

## Tokens

They live in `server/resources/css/tokens.css`, with light and dark mode via `.dark` or `[data-theme=dark]`. Features use the Tailwind classes generated from them and never raw values: `h-[13px]`, `bg-[#…]` and `w-(--x)` are rejected by ESLint.

| Token | Value |
| --- | --- |
| Surfaces | background `#fff`, sidebar `#fbfbfa`, muted `#f4f4f2`, hover `#efefed` |
| Lines | border `#e9e9e7`, input `#dcdcd8` |
| Text | foreground `#1f2023`, muted `#5f6168`, subtle `#8b8d93` |
| Accent | primary `#5e6ad2`, only for the primary action, focus and selection |
| Signals | ten `signal-*` colours for status, type, priority, labels (8), avatars and app icons |
| Radius | 4 (chips), 6 (controls, cards), 8 (dialogs, menus) |
| Type | 12, 13, 14 (base), 16, 18, 20 |
| Sizes | control 32, dense 28, row 36, toolbar 44, sidebar 224, panel 480, board column 280 |

## Layers

- `ui/shadcn/` holds the primitives. Only `ui/` may import `radix-ui`, `cmdk`, `sonner` and `cva`.
- `ui/` holds the components features use. Their props are listed below. A missing component is added here, once, not built inside a feature.
- Features compose `ui/` components and Tailwind layout classes (flex, grid, gap, padding from the scale). They carry no visual style of their own.

## Components

Props are listed in full. The props listed after "new" were added for the shadcn rebuild.

| Area | Component | Props |
| --- | --- | --- |
| Buttons | `Button` | `variant` (one of `filled`, `outlined`, `text`, `quiet`, `neutral`, `tonal`, `danger`, `raised`, `fab`), `icon`, `endIcon`, `compact`, `block`, `align`, `href`, `download`, `target`, and every button prop |
| | `IconButton` | `icon`, `label`, `small`, `filled`, `tip`, `tipAlign` |
| | `IconLink` | `href`, `icon`, `label`, `download`, `target` |
| | `Tip` (new) | `label`, `side`, `align`, `children` |
| | `RowButton` (new) | every button prop |
| | `RoundButton` | `icon`, `label`, `tone`, `wide`, `pressed` |
| | `ToolbarButton` | `icon`, `label`, `shortcut`, `pressed`, `menu`, `text`, `width` |
| Dialogs | `Dialog` | `open`, `onOpenChange`, `title`, `description`, `closeLabel`, `width`, `actions`, `children` |
| | `DialogActions` | |
| | `FullscreenDialog` | `label`, `onClose`, `onKeyDown`, `children` |
| | `Surface` | `open`, `anchor`, `position`, `width`, `onClose`, `placement`, `padding`, `label`, `restoreFocus`, `rounded` |
| Menus | `Menu` | `trigger`, `entries`, `align`, `side`, `open`, `onOpenChange`, `restoreFocus` |
| | `ContextMenu` | `children`, `entries`, `onOpen`, `disabled` |
| | Menu entry | an item, a separator, a heading or a node. An item takes `label`, `icon`, `description`, `shortcut`, `checked`, `selected`, `danger`, `disabled`, `submenu`, `onHighlight` and `onSelect` |
| Fields | `TextField` | `label` (shown above the field), `error`, `helper`, `trailing`, `filled`, and every input prop |
| | `SelectField` | `label`, `value`, `defaultValue`, `name`, `disabled`, `onChange`, `children` as `<option>` |
| | `Select` | `label`, `value`, `options`, `onChange`, `onHighlight`, `width`, `field`, `pill`, `property` |
| | `Switch` | `checked`, `onChange`, `label`, `disabled` |
| | `Checkbox` | `label`, `checked`, `defaultChecked`, `onChange`, `name`, `disabled` |
| | `SearchField` | `label`, `placeholder`, `value`, `onChange`, `onClear`, `onSubmit`, `inputRef`, `inputProps`, `maxWidth`, `squareBottom` |
| | `InlineInput` | `variant` (one of `plain`, `outlined`, `title`, `filled`), `multiline`, `width`, `height` |
| | `DateField` | `plain`, `placeholder`, `compact`, `locale`, `label`, `value`, `onChange`, `openLabel`, `min`, `error` |
| Layout | `Page` | `title`, `lead`, `actions`, `width` |
| | `NavItem` | `href`, `icon`, `label`, `active`, `drop`, `prefetch`, `count`, `trailing` |
| | `NavSection` (new) | `title`, `action`, `children` |
| | `TabLinks` (new) | `tabs` (each an `id`, `label` and `href`), `active`, `label` |
| | `Properties` and `Property` (new) | `Property` takes `label` and `children` |
| | `Section` (new) | `title`, `hint`, `actions`, `children`, `className` |
| | `RowList` and `RowItem` (new) | `RowList` takes `label`; `RowItem` takes `href`, `onClick`, `unread`, `selected`, `className` |
| Identity | `Avatar` | `name`, `size`, `label` |
| | `AvatarButton` | `name`, `id`, `size`, `label` |
| | `Icon` | `icon` (a Lucide icon), `size`, `filled`, `className` |
| Signals | `Dot` | `signal`, `small` |
| | `SignalIcon` | `signal`, `label`, `children` |
| | `Tag` | `signal`, `icon`, `strong` |
| | `StatusChip` | `label`, `signal`, `tone`, `icon`, `href`, `title` |
| | `TagChip` | `label`, `selected`, `onClick`, `onDelete` |
| | `ToggleChip` | `label`, `pressed`, `onChange` |
| | `FilterChip` | `label`, `icon`, `value`, `entries`, `onClear` |

The signal helpers in `ui/theme/signal` are `signalOf`, `LABEL_SIGNALS`, `AVATAR_SIGNALS` and `APP_SIGNALS`.

## Content security policy

Pages run with `style-src 'self' 'nonce-…'`. A library that injects `<style>` elements gets the nonce from `ui/hooks/csp.ts` (`__webpack_nonce__`, read by Radix scroll lock) or from a build plugin (`scripts/sonnerNonce.ts`). Never add `'unsafe-inline'` to `style-src`; `e2e/office-shell.spec.ts` fails on CSP errors.

## Still on MUI

These are replaced during the migration and then MUI, Emotion and the MUI theme are removed:

- EmptyState, FileNodePicker, FileTypeIcon, ProgressBar, Skeleton, Snackbar (moving to sonner)
- In `kit`: ChoiceGroup, ColorPicker, Combobox, DisclosureSection, FloatingBar, GridPicker, ListAction, MultiSelectField, Pressable, RadioChoices, SearchInput, SplitButton, Stepper, SuggestList, TileButton

## Migrating a feature

1. Replace every `@mui` import and `sx` with `ui/` components and Tailwind layout classes. Move a dialog together with the popups inside it, because the Radix focus trap and MUI menus fight.
2. Clean up while you are there:
   - Data comes as Inertia props, and changes are Inertia visits. Remove client caches, `useEffect` fetching and state that mirrors props.
   - Delete dead code, unused exports and unused i18n keys.
   - When two features build the same thing, it becomes one `ui/` component.
3. The reference is Projekt's board, backlog and issue panel (`features/projects`).
4. Prove it:
   - Screenshots before and after at 1440x900, device scale 2.
   - `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` and `cargo xtask verify` all pass.
   - The feature's line count before and after.
