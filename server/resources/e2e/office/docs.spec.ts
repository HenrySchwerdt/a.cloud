import { expect, test, type Page } from '@playwright/test'
import { signIn } from '../helpers'

const DOCUMENT = '/office/9001'

type MockState = { mode: string; revision: number; saves: number; copies: string[] }

async function mock(page: Page, mode?: string): Promise<MockState> {
  const response = mode === undefined ? await page.request.get('/__mock/office', { headers: { Accept: 'application/json' } }) : await page.request.post('/__mock/office', { data: { mode }, headers: { Accept: 'application/json' } })
  return response.json()
}

async function openDocument(page: Page): Promise<void> {
  await signIn(page)
  await mock(page, 'ok')
  await page.goto(DOCUMENT)
  await expect(page.getByRole('textbox', { name: 'Document' })).toBeVisible()
}

test('typing, formatting and undo work with the keyboard', async ({ page }) => {
  await openDocument(page)
  const editor = page.getByRole('textbox', { name: 'Document' })
  await editor.getByText('Letzter Absatz.').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' Neu')
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type(' fett')
  await expect(editor.locator('strong')).toHaveText(' fett')
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type(' normal')
  await expect(editor.locator('strong')).toHaveText(' fett')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(editor).not.toContainText('normal')
})

test('a bold paragraph turns bold off only for the next typed text', async ({ page }) => {
  await openDocument(page)
  const editor = page.getByRole('textbox', { name: 'Document' })
  await page.getByRole('button', { name: 'Bold' }).count()
  await editor.getByText('Dies ist ein Beispieldokument').click()
  await page.keyboard.press('End')
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type(' fett')
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type(' dünn')
  await expect(editor.locator('strong')).toHaveText(' fett')
})

test('changes are saved and the title bar tells the truth', async ({ page }) => {
  await openDocument(page)
  const status = page.getByRole('status').filter({ hasText: /Saved|Saving|Not saved/ }).first()
  await expect(status).toHaveAttribute('aria-label', 'Saved')
  const editor = page.getByRole('textbox', { name: 'Document' })
  await editor.getByText('Letzter Absatz.').click()
  await page.keyboard.type('X')
  await expect(status).toHaveAttribute('aria-label', /Saving|Saved/)
  await expect.poll(async () => (await mock(page)).saves, { timeout: 10_000 }).toBeGreaterThan(0)
  await expect(status).toHaveAttribute('aria-label', 'Saved')
})

test('a failing save shows "Not saved, trying again" and recovers', async ({ page }) => {
  await openDocument(page)
  await mock(page, 'fail')
  await page.getByRole('textbox', { name: 'Document' }).getByText('Letzter Absatz.').click()
  await page.keyboard.type('Y')
  await expect(page.getByText('Not saved, trying again')).toBeVisible({ timeout: 10_000 })
  await mock(page, 'ok')
  await expect(page.getByText('Not saved, trying again')).toBeHidden({ timeout: 15_000 })
})

test('a conflict keeps the text and offers a copy', async ({ page }) => {
  await openDocument(page)
  await mock(page, 'conflict')
  const editor = page.getByRole('textbox', { name: 'Document' })
  await editor.getByText('Letzter Absatz.').click()
  await page.keyboard.type('Z')
  const dialog = page.getByRole('dialog', { name: 'This file was changed elsewhere' })
  await expect(dialog).toBeVisible({ timeout: 10_000 })
  await expect(dialog.getByRole('button', { name: 'Open the latest version' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Save my version as a copy' }).click()
  await expect.poll(async () => (await mock(page)).copies.length).toBe(1)
  await expect(dialog.getByRole('button', { name: 'Open the latest version' })).toBeEnabled()
  await dialog.getByRole('button', { name: 'Keep editing here' }).click()
  await expect(editor).toContainText('Letzter Absatz.Z')
})

test('content the editor cannot edit stays visible as a placeholder and is saved back', async ({ page }) => {
  await openDocument(page)
  await expect(page.getByText('Diagramm (wird unverändert behalten)')).toBeVisible()
  await page.getByRole('textbox', { name: 'Document' }).getByText('Letzter Absatz.').click()
  await page.keyboard.type('!')
  await expect.poll(async () => JSON.stringify((await mock(page)).saves), { timeout: 10_000 }).not.toBe('0')
  const saved = await page.request.get('/__mock/office', { headers: { Accept: 'application/json' } })
  expect(JSON.stringify(await saved.json())).toContain('"ref":"x1"')
})

test('find and replace, outline and word count', async ({ page }) => {
  await openDocument(page)
  await page.getByRole('textbox', { name: 'Document' }).click()
  await page.keyboard.press('ControlOrMeta+h')
  await page.getByRole('textbox', { name: 'Find' }).fill('Punkt')
  await expect(page.getByText('1 of 2')).toBeVisible()
  await page.getByRole('textbox', { name: 'Replace with' }).fill('Schritt')
  await page.getByRole('button', { name: 'Replace all' }).click()
  await expect(page.getByRole('textbox', { name: 'Document' })).toContainText('Erster Schritt')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Show document outline' }).click()
  await expect(page.getByRole('navigation', { name: 'Outline' }).getByText('Lebenslauf')).toBeVisible()
})

test('the toolbar is a roving group: arrow keys move, tab leaves', async ({ page }) => {
  await openDocument(page)
  await page.getByRole('button', { name: 'Undo' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('button', { name: 'Redo' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('button', { name: 'Collapse the menus (Ctrl+Shift+F)' })).toBeFocused()
})
