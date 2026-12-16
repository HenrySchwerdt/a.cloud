# Shared UI components

Use the shared components in `server/resources/js/ui` for feature controls. Import buttons from `@/ui/Button`, menus from `@/ui/Menu`, and editor controls from `@/ui/kit`.

## Choosing a control

- `Button` and `IconButton` provide standard actions and accessible icon labels.
- `Menu` takes a trigger and typed entries. Use `Select` for a single value and `Combobox` for searchable options.
- `ToolbarButton`, `SegmentedIcons`, and `SplitButton` support compact toolbars.
- `InlineInput` supports title, filled, and outlined fields. Set `multiline` for descriptions. Use `DateField` and `TimeField` for date and time entry.
- `Surface` anchors a popover to an element. Set `rounded` for the rounded surface treatment.
- `Gallery`, `GridPicker`, and `ColorPicker` provide shared visual pickers.
- `SearchInput` provides the search field. Use `FilterChip` for selectable filters.
- `DisclosureSection` groups collapsible content. `TileButton` provides a clickable tile.

## Styling and verification

Use Material theme roles such as `text.secondary`, `surfaceContainer`, and `outlineVariant`. Shared dimensions live in `ui/theme/tokens.ts`. Add reusable behavior to the shared component when multiple features need it.

Add examples to `server/resources/dev/Showcase.tsx` and inspect the component gallery in the development server. From `server`, run `pnpm typecheck`, `pnpm lint`, and `pnpm build` to check changes.
