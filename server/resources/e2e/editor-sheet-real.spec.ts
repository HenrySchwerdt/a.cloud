import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { putFile, rootFolderId, signIn, unique } from './helpers'

const CORPUS = '../crates/office/tests/corpus/xlsx/format01.xlsx'
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const SHOTS = 'tests/screenshots/editor/spreadsheet'

async function upload(page: Page): Promise<number> {
  await signIn(page)
  const root = await rootFolderId(page)
  const name = `${unique('sheet')}.xlsx`
  await putFile(page, root, name, readFileSync(CORPUS), XLSX)
  const listing = await page.request.get(`/files/folders/${root}/children`, { headers: { Accept: 'application/json' } })
  const body: { entries: { id: number; name: string }[] } = await listing.json()
  const found = body.entries.find((entry) => entry.name === name)
  if (!found) throw new Error('uploaded file not listed')
  return found.id
}

async function cell(page: Page, row: number, col: number): Promise<string> {
  return (await page.locator(`[data-cell="${row}:${col}"]`).textContent()) ?? ''
}

async function sharedStrings(page: Page, id: number): Promise<string> {
  const response = await page.request.get(`/files/${id}/content`)
  expect(response.ok()).toBe(true)
  const file = join(mkdtempSync(join(tmpdir(), 'sheet-e2e-')), 'saved.xlsx')
  writeFileSync(file, await response.body())
  return execFileSync('unzip', ['-p', file, 'xl/sharedStrings.xml'], { maxBuffer: 64 * 1024 * 1024 }).toString()
}

test('a workbook opens through /office/{id}?core=1, a typed cell is saved through PUT /office/{id}/bytes and is in the stored file', async ({ page }) => {
  const id = await upload(page)
  await page.goto(`/office/${id}?core=1`)
  await expect(page.getByTestId('engine-editor')).toBeVisible({ timeout: 90_000 })
  await expect(page.getByTestId('grid')).toBeVisible()
  await expect(page.getByTestId('sheet-tab-0')).toBeVisible()
  await page.getByTestId('grid-viewport').click({ position: { x: 300, y: 200 } })
  await page.keyboard.type('saved through the server')
  await page.keyboard.press('Enter')
  await page.screenshot({ path: `${SHOTS}/spreadsheet-real-1440.png` })
  await expect.poll(async () => sharedStrings(page, id), { timeout: 30_000 }).toContain('saved through the server')
  await page.reload()
  await expect(page.getByTestId('grid')).toBeVisible({ timeout: 90_000 })
  await expect.poll(async () => (await page.locator('[data-cell]').allTextContents()).join('|')).toContain('saved through the server')
  expect(await cell(page, 0, 0)).not.toBeUndefined()
})
