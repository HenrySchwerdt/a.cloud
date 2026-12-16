import { expect, test, type Page } from '@playwright/test'
import { rootFolderId, signIn, unique } from './helpers'

test.skip(process.env.E2E_REAL !== '1', 'needs the real server')
test.use({ locale: 'de-DE' })

async function createSheet(page: Page): Promise<{ id: number; location: string; headers: Record<string, string> }> {
  await signIn(page)
  const parentId = await rootFolderId(page)
  const cookie = (await page.context().cookies()).find((item) => item.name === 'XSRF-TOKEN')
  if (!cookie) throw new Error('no XSRF cookie')
  const headers = { 'X-XSRF-TOKEN': decodeURIComponent(cookie.value), Accept: 'text/html' }
  const created = await page.request.post('/office', { data: { parentId, kind: 'spreadsheet', name: unique('Budget') }, headers, maxRedirects: 0 })
  expect(created.status()).toBe(302)
  const location = created.headers().location
  if (!location) throw new Error('no editor location')
  return { id: Number(location.split('/').at(-1)), location, headers }
}

type Cell = { v?: string | number | boolean; f?: string }

async function savedCells(page: Page, id: number): Promise<Record<string, Cell>> {
  const response = await page.request.get(`/office/${id}/model`)
  const model: { sheets: Array<{ cells: Record<string, Cell> }> } = await response.json()
  return model.sheets[0]?.cells ?? {}
}

async function withSheet(page: Page, body: (sheet: { id: number; grid: Grid }) => Promise<void>): Promise<void> {
  const { id, location, headers } = await createSheet(page)
  try {
    await page.goto(location)
    await expect(page.getByRole('grid', { name: 'Tabellenraster' })).toBeAttached()
    const canvas = page.locator('canvas')
    await expect(canvas).toBeVisible()
    await page.getByRole('textbox', { name: 'Zelleingabe' }).focus()
    await body({ id, grid: new Grid(page) })
  } finally {
    await page.request.delete(`/files/${id}`, { headers: { ...headers, Accept: 'application/json' } })
  }
}

class Grid {
  constructor(private page: Page) {}

  async point(col: number, row: number): Promise<{ x: number; y: number }> {
    const box = await this.page.locator('canvas').boundingBox()
    if (!box) throw new Error('no canvas')
    return { x: box.x + 46 + col * 100 + 50, y: box.y + 24 + row * 21 + 10 }
  }

  async click(col: number, row: number, modifiers: Array<'Shift' | 'ControlOrMeta'> = []): Promise<void> {
    const { x, y } = await this.point(col, row)
    for (const key of modifiers) await this.page.keyboard.down(key)
    await this.page.mouse.click(x, y)
    for (const key of modifiers) await this.page.keyboard.up(key)
    await this.page.getByRole('textbox', { name: 'Zelleingabe' }).focus()
  }

  async type(text: string, end: 'Enter' | 'Tab' = 'Enter'): Promise<void> {
    await this.page.keyboard.type(text)
    await this.page.keyboard.press(end)
  }

  nameBox() {
    return this.page.getByRole('textbox', { name: 'Namenfeld' })
  }
}

test('selection works like Google Sheets: click, shift, ctrl, headers, name box', async ({ page }) => {
  await withSheet(page, async ({ grid }) => {
    await grid.click(1, 1)
    await expect(grid.nameBox()).toHaveValue('B2')
    await grid.click(3, 3, ['Shift'])
    await expect(grid.nameBox()).toHaveValue('B2:D4')
    await grid.click(5, 5, ['ControlOrMeta'])
    await expect(page.getByRole('status', { name: 'Zusammenfassung der Auswahl' })).toHaveCount(0)
    const header = await grid.point(2, -1)
    await page.mouse.click(header.x, header.y + 0)
    await expect(grid.nameBox()).toHaveValue('C:C')
    await page.keyboard.press('ControlOrMeta+a')
    await expect(grid.nameBox()).toHaveValue('A:XFD')
    await grid.nameBox().fill('C5')
    await page.keyboard.press('Enter')
    await expect(grid.nameBox()).toHaveValue('C5')
    await page.keyboard.press('Shift+ArrowDown')
    await page.keyboard.press('Shift+ArrowRight')
    await expect(grid.nameBox()).toHaveValue('C5:D6')
  })
})

test('typing, tab, enter, F2, escape and delete follow Google Sheets', async ({ page }) => {
  await withSheet(page, async ({ id, grid }) => {
    await grid.type('Name', 'Tab')
    await grid.type('Menge', 'Tab')
    await grid.type('Summe')
    await expect(grid.nameBox()).toHaveValue('A2')
    await grid.type('Apfel', 'Tab')
    await grid.type('3', 'Tab')
    await grid.type('=B2*2')
    await expect(grid.nameBox()).toHaveValue('A3')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('F2')
    await page.keyboard.type('x')
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('textbox', { name: 'Formelleiste' })).toHaveValue('=B2*2')
    await expect.poll(() => savedCells(page, id), { timeout: 20_000 }).toMatchObject({ 'r1:c1': { v: 'Name' }, 'r2:c1': { v: 'Apfel' }, 'r2:c2': { v: 3 }, 'r2:c3': { f: 'B2*2', v: 6 } })
    await page.keyboard.press('Delete')
    await expect.poll(async () => (await savedCells(page, id))['r2:c3'], { timeout: 20_000 }).toBeUndefined()
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(async () => (await savedCells(page, id))['r2:c3']?.f, { timeout: 20_000 }).toBe('B2*2')
  })
})

test('fill handle and Ctrl+D continue series and adjust formulas', async ({ page }) => {
  await withSheet(page, async ({ id, grid }) => {
    await grid.type('1')
    await grid.type('2')
    await grid.click(0, 0)
    await grid.click(0, 1, ['Shift'])
    const handle = await grid.point(0, 1)
    await page.mouse.move(handle.x + 50 - 1, handle.y + 10 - 1)
    await page.mouse.down()
    const end = await grid.point(0, 4)
    await page.mouse.move(end.x, end.y, { steps: 6 })
    await page.mouse.up()
    await expect.poll(async () => {
      const cells = await savedCells(page, id)
      return [2, 3, 4].map((row) => cells[`r${row + 1}:c1`]?.v)
    }, { timeout: 20_000 }).toEqual([3, 4, 5])
    await grid.click(2, 0)
    await grid.type('=A1+1')
    await grid.click(2, 0)
    await grid.click(2, 3, ['Shift'])
    await page.keyboard.press('ControlOrMeta+d')
    await expect.poll(async () => (await savedCells(page, id))['r4:c3']?.f, { timeout: 20_000 }).toBe('A4+1')
  })
})

test('copy and paste carry values, formulas and text through the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await withSheet(page, async ({ id, grid }) => {
    await grid.type('Umsatz', 'Tab')
    await grid.type('42')
    await grid.click(0, 0)
    await grid.click(1, 0, ['Shift'])
    await page.keyboard.press('ControlOrMeta+c')
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('Umsatz\t42')
    await grid.click(0, 3)
    await page.keyboard.press('ControlOrMeta+v')
    await expect.poll(async () => {
      const cells = await savedCells(page, id)
      return [cells['r4:c1']?.v, cells['r4:c2']?.v]
    }, { timeout: 20_000 }).toEqual(['Umsatz', 42])
    await page.evaluate(() => navigator.clipboard.writeText('a\tb\n1,5\t2'))
    await grid.click(4, 0)
    await page.keyboard.press('ControlOrMeta+v')
    await expect.poll(async () => (await savedCells(page, id))['r2:c5']?.v, { timeout: 20_000 }).toBe(1.5)
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(async () => (await savedCells(page, id))['r2:c5'], { timeout: 20_000 }).toBeUndefined()
    await page.keyboard.press('ControlOrMeta+Shift+z')
    await expect.poll(async () => (await savedCells(page, id))['r2:c5']?.v, { timeout: 20_000 }).toBe(1.5)
  })
})

test('German formula names and separators are accepted', async ({ page }) => {
  await withSheet(page, async ({ id, grid }) => {
    await grid.type('2')
    await grid.type('3')
    await grid.type('=SUMME(A1:A2;0,5)')
    await expect.poll(async () => (await savedCells(page, id))['r3:c1'], { timeout: 20_000 }).toMatchObject({ f: 'SUM(A1:A2,0.5)', v: 5.5 })
  })
})

test('the sheet loads without a policy error and the calculation engine runs', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()) })
  page.on('pageerror', (error) => problems.push(error.message))
  await withSheet(page, async ({ id, grid }) => {
    await grid.type('2')
    await grid.type('=A1*21')
    await expect.poll(async () => (await savedCells(page, id))['r2:c1'], { timeout: 20_000 }).toMatchObject({ f: 'A1*21', v: 42 })
  })
  expect(problems.filter((text) => /Content Security Policy|wasm|worker/i.test(text))).toEqual([])
})

async function styleOf(page: Page, id: number, key: string): Promise<{ font?: { bold?: boolean; italic?: boolean }; fill?: string; numFmt?: string; align?: { horizontal?: string } } | undefined> {
  const response = await page.request.get(`/office/${id}/model`)
  const model: { styles: Array<{ font?: { bold?: boolean; italic?: boolean }; fill?: string; numFmt?: string; align?: { horizontal?: string } }>; sheets: Array<{ cells: Record<string, { s?: number }> }> } = await response.json()
  const index = model.sheets[0]?.cells[key]?.s
  return index === undefined ? undefined : model.styles[index]
}

test('function autocomplete and signature help appear while typing a formula', async ({ page }) => {
  await withSheet(page, async ({ grid }) => {
    await page.keyboard.type('=SU')
    const list = page.getByRole('listbox', { name: 'Funktionen' })
    await expect(list.getByRole('option', { name: /SUMME/ }).first()).toBeVisible()
    await expect(list.getByRole('option', { name: /^SUMMEWENN Summe/ })).toBeVisible()
    await expect(list).toContainText('Summe aller Zahlen')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('textbox', { name: 'Formelleiste' })).toHaveValue('=SUMME(')
    await page.keyboard.type('A1;')
    await expect(page.getByText('Zahl1; [Zahl2; …]').or(page.getByText('Zahl2'))).toBeVisible()
    await page.keyboard.press('Escape')
    await grid.nameBox().focus()
  })
})

test('toolbar buttons format the selection and the saved file keeps it', async ({ page }) => {
  await withSheet(page, async ({ id, grid }) => {
    await grid.type('Titel')
    await grid.type('1234,5')
    await grid.click(0, 0)
    await page.getByRole('button', { name: /^Fett/ }).click()
    await page.getByRole('button', { name: /^Kursiv/ }).click()
    await page.getByRole('button', { name: /^Zentriert|Mittig|Zentrier/ }).first().click()
    await expect.poll(async () => (await styleOf(page, id, 'r1:c1'))?.font?.bold, { timeout: 20_000 }).toBe(true)
    expect((await styleOf(page, id, 'r1:c1'))?.font?.italic).toBe(true)
    expect((await styleOf(page, id, 'r1:c1'))?.align?.horizontal).toBe('center')
    await grid.click(0, 1)
    await page.getByRole('button', { name: /Als Währung formatieren/ }).click()
    await expect.poll(async () => (await styleOf(page, id, 'r2:c1'))?.numFmt, { timeout: 20_000 }).toContain('€')
    await page.getByRole('button', { name: /Dezimalstelle.*(erhöhen|mehr)|Mehr Dezimal/i }).first().click()
  })
})

test('paste of html tables from Excel and Google Sheets works from the keyboard', async ({ page }) => {
  await withSheet(page, async ({ id, grid }) => {
    await grid.click(1, 1)
    await page.evaluate(() => {
      const editor = document.activeElement
      const data = new DataTransfer()
      data.setData('text/html', '<html><body><table><tr><td>Excel</td><td x:num="1234.5">1.234,50</td></tr><tr><td>zwei</td><td>3</td></tr></table></body></html>')
      data.setData('text/plain', 'Excel\t1.234,50\nzwei\t3\n')
      editor?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    })
    await expect.poll(async () => {
      const cells = await savedCells(page, id)
      return [cells['r2:c2']?.v, cells['r2:c3']?.v, cells['r3:c2']?.v, cells['r3:c3']?.v]
    }, { timeout: 20_000 }).toEqual(['Excel', 1234.5, 'zwei', 3])
    await grid.click(5, 5)
    await page.evaluate(() => {
      const editor = document.activeElement
      const data = new DataTransfer()
      data.setData('text/html', '<google-sheets-html-origin><table data-sheets-root="1"><tbody><tr><td data-sheets-value="{&quot;1&quot;:3,&quot;3&quot;:7}">7</td><td data-sheets-value="{&quot;1&quot;:2,&quot;2&quot;:&quot;Sheets&quot;}">Sheets</td></tr></tbody></table></google-sheets-html-origin>')
      editor?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    })
    await expect.poll(async () => {
      const cells = await savedCells(page, id)
      return [cells['r6:c6']?.v, cells['r6:c7']?.v]
    }, { timeout: 20_000 }).toEqual([7, 'Sheets'])
  })
})
