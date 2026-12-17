import { expect, test } from '@playwright/test'
import { ADMIN, completeSetup, loginForm, resetMock, signIn } from './helpers'

test.describe.serial('first start', () => {
  test('a fresh server sends visitors to the setup page and creates the first admin', async ({ page }) => {
    await resetMock(page)
    await page.goto('/files')
    await expect(page).toHaveURL(/\/(setup|login)/)
    await page.goto('/setup')
    await expect(page.getByRole('heading', { name: 'Set up a.cloud' })).toBeVisible()
    await page.getByLabel('Full name').fill(ADMIN.name)
    await page.getByLabel('Username').fill(ADMIN.login)
    await page.getByLabel('Password', { exact: true }).fill('short')
    await page.getByLabel('Confirm password').fill('different')
    await expect(page.getByText('Use at least 10 characters')).toBeVisible()
    await expect(page.getByText('The passwords do not match')).toBeVisible()
    await completeSetup(page)
    await expect(page.getByRole('heading', { level: 1 }).or(page.getByRole('navigation', { name: 'Folder path' }))).toBeVisible()
  })

  test('login rejects a wrong password and accepts the right one', async ({ page }) => {
    await page.goto('/login')
    await loginForm(page, ADMIN.login, 'wrong password here')
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 60_000 })
    await signIn(page)
    await expect(page.getByRole('button', { name: /Account of/ })).toBeVisible()
  })

  test('signing out returns to the login page', async ({ page }) => {
    await signIn(page)
    await page.getByRole('button', { name: /Account of/ }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login/)
  })

  test('the session is stored for the other specs', async ({ page }) => {
    await signIn(page)
    await page.context().storageState({ path: 'resources/e2e/.auth/admin.json' })
  })
})
