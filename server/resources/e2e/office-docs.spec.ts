import { expect, test, type Page } from '@playwright/test'
import { rootFolderId, signIn, unique } from './helpers'

test.skip(process.env.E2E_REAL !== '1', 'needs the real server')

type Model = { doc: { content: { type: string; attrs?: Record<string, unknown>; content?: { text?: string; marks?: { type: string }[] }[] }[] } }

async function xsrf(page: Page): Promise<string> {
  const cookie = (await page.context().cookies()).find((item) => item.name === 'XSRF-TOKEN')
  if (!cookie) throw new Error('no XSRF cookie')
  return decodeURIComponent(cookie.value)
}

async function createDocument(page: Page): Promise<{ id: number; url: string }> {
  const parentId = await rootFolderId(page)
  const created = await page.request.post('/office', { data: { parentId, kind: 'document', name: unique('Bericht') }, headers: { 'X-XSRF-TOKEN': await xsrf(page), Accept: 'text/html' }, maxRedirects: 0 })
  expect(created.status()).toBe(302)
  const url = created.headers().location
  if (!url) throw new Error('no editor location')
  return { id: Number(url.split('/').at(-1)), url }
}

async function savedModel(page: Page, id: number): Promise<Model> {
  const response = await page.request.get(`/office/${id}/model`, { headers: { Accept: 'application/json' } })
  return response.json()
}

test('a document can be written, formatted, saved, reopened and downloaded', async ({ page }) => {
  await signIn(page)
  const { id, url } = await createDocument(page)
  try {
    await page.goto(url)
    const editor = page.getByRole('textbox', { name: 'Document' })
    await expect(editor).toBeVisible()
    await editor.click()
    await page.keyboard.type('Erster Absatz mit ')
    await page.keyboard.press('ControlOrMeta+b')
    await page.keyboard.type('fettem')
    await page.keyboard.press('ControlOrMeta+b')
    await page.keyboard.type(' Text.')
    await page.keyboard.press('Enter')
    await page.keyboard.type('1. Punkt eins')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Punkt zwei')
    await expect(editor.locator('strong')).toHaveText('fettem')
    await expect(page.getByRole('status').first()).toHaveAttribute('aria-label', 'Saved', { timeout: 15_000 })
    await expect
      .poll(async () => JSON.stringify(await savedModel(page, id)), { timeout: 15_000 })
      .toContain('Punkt zwei')
    await page.reload()
    await expect(page.getByRole('textbox', { name: 'Document' })).toContainText('Erster Absatz mit fettem Text.')
    await expect(page.getByRole('textbox', { name: 'Document' }).locator('strong')).toHaveText('fettem')
    const download = await page.request.get(`/files/${id}/content?download=1`)
    expect(download.status()).toBe(200)
    expect((await download.body()).subarray(0, 2).toString('latin1')).toBe('PK')
  } finally {
    await page.request.delete(`/files/${id}`, { headers: { 'X-XSRF-TOKEN': await xsrf(page), Accept: 'application/json' } })
  }
})

test('tables: insert from the menu, colour a cell, add a column with the plus handle, resize', async ({ page }) => {
  await signIn(page)
  const { id, url } = await createDocument(page)
  try {
    await page.goto(url)
    const editor = page.getByRole('textbox', { name: 'Document' })
    await editor.click()
    await page.getByRole('menuitem', { name: 'Insert' }).click()
    await page.getByRole('menuitem', { name: 'Table' }).hover()
    await page.getByRole('gridcell', { name: '3 × 4' }).click()
    await expect(editor.locator('table')).toBeVisible()
    await expect(editor.locator('tr')).toHaveCount(3)
    await page.keyboard.type('A')
    await page.getByRole('button', { name: 'Insert column' }).first().click({ force: true })
    await expect(editor.locator('tr').first().locator('td')).toHaveCount(5)
    await expect(page.getByRole('separator', { name: /column width/ })).toHaveCount(5)
    const handle = page.getByRole('separator', { name: /column width/ }).first()
    const before = await editor.locator('td').first().boundingBox()
    await expect(handle).toBeVisible()
    const box = await handle.boundingBox()
    if (!box || !before) throw new Error('no handle')
    const x = box.x + box.width / 2
    const y = box.y + box.height * 0.75
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 30, y, { steps: 6 })
    await page.mouse.move(x + 60, y, { steps: 6 })
    await page.mouse.up()
    const after = await editor.locator('td').first().boundingBox()
    expect(after?.width ?? 0).toBeGreaterThan(before.width + 20)
    await expect.poll(async () => JSON.stringify(await savedModel(page, id)), { timeout: 15_000 }).toContain('"widths"')
  } finally {
    await page.request.delete(`/files/${id}`, { headers: { 'X-XSRF-TOKEN': await xsrf(page), Accept: 'application/json' } })
  }
})

test('rename and version history are connected to the product', async ({ page }) => {
  await signIn(page)
  const { id, url } = await createDocument(page)
  try {
    await page.goto(url)
    await expect(page.getByRole('textbox', { name: 'Document' })).toBeVisible()
    const title = page.getByRole('textbox', { name: 'Rename' })
    const renamed = unique('Neuer Titel')
    await title.fill(renamed)
    await title.press('Enter')
    await expect.poll(async () => (await (await page.request.get(`/files/${id}`, { headers: { Accept: 'application/json' } })).json()).name, { timeout: 10_000 }).toBe(`${renamed}.docx`)
    await page.getByRole('button', { name: 'Version history' }).click()
    await expect(page.getByRole('dialog', { name: 'Version history' })).toBeVisible()
  } finally {
    await page.request.delete(`/files/${id}`, { headers: { 'X-XSRF-TOKEN': await xsrf(page), Accept: 'application/json' } })
  }
})
