# Spreadsheet editor status

## Done

- Sheet tabs: add, rename (inline, F2, double click), delete with confirmation (never the last visible sheet), duplicate, move (menu, Alt+Shift+arrows, drag), tab colour, hide and unhide, all-sheets menu, tab context menu and chevron. Every action is one undo step and is sent as sheet patches (`addedSheets`, `removedSheets`, `sheetOrder`, per sheet `name`, `state`, `tabColor`; an empty `tabColor` clears it).
- Renaming rewrites sheet-qualified references in all cell formulas and in defined names. Deleting a sheet turns references to it into `#REF!` and drops defined names scoped to it. References inside charts, conditional formats and data validations are not rewritten.
- Column filter: Data > Create a filter (also the toolbar button) on the selection or its data region; a dropdown button on every header cell opens a menu with sort, a condition (contains, does not contain, starts or ends with, equal, not equal, greater and less, with or without equal) and a values checklist with search. Rows that do not match are hidden (saved as hidden rows) and the criteria are saved in `autoFilter` with `filters` and `customFilters`. Undo and redo cover the whole step.
- Conditional formatting: Format > Conditional formatting opens a dialog that lists and removes the rules of the sheet and adds rules for greater than, less than, equal, between, text contains and duplicate values with a red, yellow, green or blue highlight. Saved as `conditionalFormatting` with `cfRule` and `dxf` entries in `styles.xml`; existing blocks with other rule types (colour scales, data bars, expressions, top ten) are left in the file untouched when the supported ones are edited.
- Header context menus: right click on a column or row header (or a cell) for insert, delete, hide, show hidden, sort and freeze up to here.
- Number formats: the format dropdown has a custom entry with a live preview; the presets follow the locale.
- Charts: Insert > Insert chart and Line chart build a column or line chart from the selection (header row and a text first column are detected). The chart is drawn over the grid, can be switched between column and line or deleted from its context menu, and is written as a drawing part with a chart part (`xl/drawings`, `xl/charts`, relationships and content types). Charts written by other programs are read when they are a single column or line chart with simple references; all other chart types stay in the file untouched.
- Merge and unmerge, freeze, sort, fill handle, aggregates: present and covered by tests.
- Phone (390 px): the sheet opens read-only (the editor shell switches to view mode and the store stops being writable).
- Print: the grid is not printed as a canvas; a table of the used range with the displayed values is rendered when the print media query matches.

- Row and column inserts and deletes move filters (with their column criteria), conditional formats, data validations, chart anchors and series references (also from other sheets), merges and frozen panes; one undo step.
- Charts: drag the body to move, drag a corner to resize (anchors snap to cells), Delete removes the selected chart, double click or Edit chart sets title and axis titles (written to the chart part, read back).
- Data validation: Data > Data validation (list of items, list from a range, whole number, number, text length with conditions); a dropdown button in list cells; invalid input is rejected with a notice or, for warning rules, accepted with the notice. Saved as `dataValidations`.

## Not done, and why

- A filter keeps its criteria when cells change; re-applying it needs opening the menu and pressing OK.
- Filter types other than value lists and custom conditions (colour, top ten, dynamic dates) are not shown; if a file has them, only the supported columns are read, and creating a new filter replaces the old one.
- Conditional format rules apply the first matching rule only and the editor has no rule reordering, colour pickers or formula rules.
- Charts: only clustered column and line with a shared category range; no legend settings, secondary axes, stacked or pie charts. A chart on a sheet that is added in the same save is written with the next save.
- The in-grid chart is drawn with SVG and the series colours follow the theme; the exported file uses fixed series colours.
- Find and replace, cell comments and notes, a borders toolbar menu, vertical alignment, named range display and paste of HTML tables from other apps are not built (the commands stay hidden until they have handlers).
- Data validation: custom formula and date rules are kept in files and enforced as always allowed; they cannot be created in the dialog. Charts are cleared when a sheet is duplicated.
- The gridcraft crates were evaluated for XLSX, chart and validation parts; not adopted here because our model keys rows and columns by id and patches them, which gridcraft-xlsx does not share, so adopting it would need a mapping layer larger than the code it replaces.
