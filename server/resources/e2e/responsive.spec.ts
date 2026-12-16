import { expect, test } from '@playwright/test'
import { seedWorkspace, signIn } from './helpers'

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('bottom navigation, floating New button and compact rows', async ({ page }) => {
    await signIn(page)
    const { folderId } = await seedWorkspace(page, 'Phone')
    await page.goto(`/files/folders/${folderId}`)
    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'New', exact: true }).last()).toBeVisible()
    await expect(page.getByRole('columnheader')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.getByRole('button', { name: 'Back' }).first().click()
    await expect(page).toHaveURL(/\/files$/)
    await page.getByRole('button', { name: 'Main menu' }).click()
    await expect(page.getByRole('link', { name: 'Trash' })).toBeVisible()
  })
})

test.describe('tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 } })

  test('sidebar becomes a drawer', async ({ page }) => {
    await signIn(page)
    await expect(page.getByRole('link', { name: 'Trash' })).toBeHidden()
    await page.getByRole('button', { name: 'Main menu' }).click()
    await expect(page.getByRole('link', { name: 'Trash' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
})

test('ten thousand entries stay virtualised', async ({ page }) => {
  await signIn(page)
  await page.goto('/files')
  const archive = page.getByRole('row', { name: /Archive/ })
  test.skip((await archive.count()) === 0, 'needs the mock archive folder')
  await archive.dblclick()
  await expect(page.getByRole('row').first()).toBeVisible()
  expect(await page.getByRole('row').count()).toBeLessThan(80)
  const rows = await page.getByRole('grid').getAttribute('aria-rowcount')
  expect(Number(rows)).toBeGreaterThan(9000)
})
