import { beforeAll, describe, expect, test } from 'vitest'
import type { EngineSession } from '@/ui/editor/engine/session'
import { entryFor, isPlain, menuTabs, needsParams, paletteGroups, type Runner } from '@/ui/editor/model/commandModel'
import { FormatStore } from '@/ui/editor/model/formatState'
import { de, en, type MessageKey } from '@/i18n/messages'
import { labelsFor } from '../../labels'
import { openSheet, sheetWasmBuilt } from './realSheet'
import { spreadsheetAdapter } from '.'

describe.skipIf(!sheetWasmBuilt)('the grid adapter on the real gridcraft engine', () => {
  let session: EngineSession
  let ran: string[]
  const runner = (readOnly: boolean): Runner => ({
    run: (id) => {
      ran.push(id)
    },
    readOnly,
    format: {},
    adapter: spreadsheetAdapter,
    openPanel: () => undefined,
    labels: labelsFor('en'),
  })
  beforeAll(async () => {
    session = await openSheet()
  })

  test('commands with required parameters stay out of menus and optional ones stay in', () => {
    const byId = (id: string) => {
      const found = session.commands().find((command) => command.id === id)
      if (!found) throw new Error(id)
      return found
    }
    expect(needsParams(byId('cell.set'))).toBe(true)
    expect(needsParams(byId('home.numberFormat'))).toBe(true)
    expect(isPlain(byId('home.bold'))).toBe(true)
    expect(isPlain(byId('edit.copy'))).toBe(true)
  })

  test('the tabs come from the engine, Home with its Font group holding Bold', () => {
    ran = []
    const tabs = menuTabs(session.commands(), spreadsheetAdapter)
    expect(tabs.map((tab) => tab.name)).toEqual(['Edit', 'Home', 'Insert', 'Formulas', 'Data', 'Review', 'View'])
    const home = tabs.find((tab) => tab.name === 'Home')
    const bold = home?.groups.find((group) => group.name === 'Font')?.commands.find((command) => command.id === 'home.bold')
    if (!bold) throw new Error('no Bold')
    expect(bold.shortcut).toBe('Mod+B')
    entryFor(bold, runner(false), false)
  })

  test('read only blocks commands that change the workbook and keeps the rest', () => {
    const commands = session.commands()
    const bold = commands.find((c) => c.id === 'home.bold')
    const copy = commands.find((c) => c.id === 'edit.copy')
    if (!bold || !copy) throw new Error('missing commands')
    expect(entryFor(bold, runner(true), false)).toMatchObject({ disabled: true })
    expect(entryFor(copy, runner(true), false)).toMatchObject({ disabled: false })
  })

  test('the palette finds a command by its label and shows the shortcut', () => {
    const groups = paletteGroups(session.commands(), 'freeze panes', runner(false), false)
    expect(groups.flatMap((group) => group.items).some((item) => item.id === 'view.freezePanes')).toBe(true)
    expect(paletteGroups(session.commands(), 'zzzzqq', runner(false), false)).toEqual([])
  })

  test('every command the menus and the palette show has an english and a german label', () => {
    const isKey = (key: string): key is MessageKey => key in en
    const shown = menuTabs(session.commands(), spreadsheetAdapter).flatMap((tab) => tab.groups.flatMap((group) => group.commands))
    expect(shown.map((command) => `editor.cmd.${command.id}`).filter((key) => !isKey(key))).toEqual([])
    const german = labelsFor('de')
    const english = labelsFor('en')
    for (const command of shown) {
      expect(english.command(command.id, '?'), command.id).toBe(command.label)
      expect(german.command(command.id, '?'), command.id).not.toBe('?')
      const key = `editor.cmd.${command.id}`
      expect(isKey(key) ? de[key] : '', command.id).toBeTruthy()
    }
    expect(german.tab('Formulas')).toBe('Formeln')
    expect(german.group('Function Library')).toBe('Funktionsbibliothek')
  })

  test('every command of the toolbar and the context menu exists in the engine', () => {
    const ids = new Set(session.commands().map((command) => command.id))
    for (const tool of spreadsheetAdapter.tools) if (tool.id !== 'divider') expect(ids.has(tool.id), tool.id).toBe(true)
    for (const id of spreadsheetAdapter.context) expect(ids.has(id), id).toBe(true)
  })

  test('the toolbar state follows the style of the active cell', () => {
    const store = new FormatStore(session, spreadsheetAdapter.queries, (run) => {
      run()
      return () => undefined
    })
    const off = store.subscribe(() => undefined)
    session.run('selection.set', { range: 'A1' })
    expect(spreadsheetAdapter.checked(store.get(), 'home.bold')).toBe(false)
    session.run('home.bold', { on: true })
    expect(spreadsheetAdapter.checked(store.get(), 'home.bold')).toBe(true)
    session.run('home.alignRight')
    expect(spreadsheetAdapter.checked(store.get(), 'home.alignRight')).toBe(true)
    expect(spreadsheetAdapter.checked(store.get(), 'home.alignLeft')).toBe(false)
    off()
  })

  test('editing through the session recalculates, undoes and saves a workbook that opens again', async () => {
    session.run('cell.set', { cell: 'B2', input: '10' })
    const view = session.window<{ cells: { r: number; c: number; t: string }[]; active: string }>({})
    expect(view.cells.find((cell) => cell.r === 1 && cell.c === 3)?.t).toBe('15')
    session.undo()
    expect(session.window<{ cells: { r: number; c: number; t: string }[] }>({}).cells.find((cell) => cell.r === 1 && cell.c === 3)?.t).toBe('6')
    const saved = session.save('xlsx')
    expect(saved.byteLength).toBeGreaterThan(1000)
    const again = await openSheet('again.xlsx', saved)
    expect(again.window<{ cells: { r: number; c: number; t: string }[] }>({}).cells.find((cell) => cell.r === 3 && cell.c === 3)?.t).toBe('20.5')
  })
})
