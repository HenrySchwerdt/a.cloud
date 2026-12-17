import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { ADMIN, loginForm, unique } from './helpers'

test.skip(process.env.E2E_REAL !== '1', 'needs the real server')
test.use({ locale: 'en-US', storageState: { cookies: [], origins: [] } })

const database = process.env.E2E_DB_URL ?? 'postgres://acloud@127.0.0.1:5499/acloud_e2e'
const login = process.env.E2E_LOGIN ?? ADMIN.login
const password = process.env.E2E_PASSWORD ?? ADMIN.password

function sql(statement: string): void {
  execFileSync('psql', [database, '-v', 'ON_ERROR_STOP=1', '-c', statement])
}

test('the keyboard moves through the list, archives, replies, composes and searches', async ({ page }) => {
  sql(`INSERT INTO mail_domains (name, created_at) VALUES ('keys.example', 0) ON CONFLICT DO NOTHING`)
  sql(
    `INSERT INTO mail_addresses (domain_id, local_part, user_id, kind, created_at) SELECT d.id, 'me', u.id, 'alias', 0 FROM mail_domains d, users u WHERE d.name = 'keys.example' AND u.username = '${login}' ON CONFLICT DO NOTHING`,
  )
  await loginForm(page, login, password)
  await page.waitForURL(/\/(files|home)/)
  await page.goto('/mail')
  await page.waitForLoadState('networkidle')
  await page.keyboard.press('c')
  const composer = page.getByRole('dialog', { name: 'Compose' })
  await expect(composer).toBeVisible()
  for (const subject of ['First keyed note', 'Second keyed note']) {
    await composer.getByLabel('To', { exact: true }).fill('me@keys.example')
    await composer.getByLabel('Subject').fill(subject)
    await composer.getByLabel('Message').fill('Hello myself')
    await composer.getByRole('button', { name: 'Send' }).click()
    await expect(composer).toBeHidden()
    if (subject.startsWith('First')) await page.keyboard.press('c')
  }
  await page.reload()
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('Second keyed note').first()).toBeVisible()
  await page.keyboard.press('j')
  await expect(page).toHaveURL(/thread=/)
  const opened = page.url()
  await page.keyboard.press('j')
  await expect(page).not.toHaveURL(opened)
  await page.keyboard.press('k')
  await expect(page).toHaveURL(opened)
  await page.keyboard.press('r')
  await expect(page.getByRole('dialog', { name: 'Compose' }).getByLabel('Subject')).toHaveValue(/^Re: /)
  await page.keyboard.press('Escape')
  await page.reload()
  await page.waitForLoadState('networkidle')
  await page.getByText('Second keyed note').first().click()
  await page.keyboard.press('e')
  await expect(page.getByRole('button', { name: /Second keyed note/ })).toHaveCount(0)
  await page.keyboard.press('/')
  await expect(page.getByRole('search').locator('input')).toBeFocused()
  await page.keyboard.type('First keyed')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/mail\/search\?q=First\+keyed/)
})

test('a draft is saved while typing and replaced by later saves, then opens again from Drafts', async ({ page }) => {
  sql(`INSERT INTO mail_domains (name, created_at) VALUES ('keys.example', 0) ON CONFLICT DO NOTHING`)
  sql(
    `INSERT INTO mail_addresses (domain_id, local_part, user_id, kind, created_at) SELECT d.id, 'me', u.id, 'alias', 0 FROM mail_domains d, users u WHERE d.name = 'keys.example' AND u.username = '${login}' ON CONFLICT DO NOTHING`,
  )
  await loginForm(page, login, password)
  await page.waitForURL(/\/(files|home)/)
  await page.goto('/mail')
  await page.waitForLoadState('networkidle')
  const idea = unique('Autosaved idea')
  await page.keyboard.press('c')
  const composer = page.getByRole('dialog', { name: 'Compose' })
  await composer.getByLabel('To', { exact: true }).fill('me@keys.example')
  await composer.getByLabel('Subject').fill(idea)
  await expect(composer.getByRole('status')).toHaveText('Draft saved', { timeout: 10_000 })
  await composer.getByLabel('Message').fill('More words')
  await expect(composer.getByRole('status')).toHaveText('')
  await expect(composer.getByRole('status')).toHaveText('Draft saved', { timeout: 10_000 })
  await composer.getByRole('button', { name: 'Save and close' }).click()
  await expect(composer).toBeHidden()
  await page.getByRole('link', { name: /Drafts/ }).click()
  await expect(page.getByText(idea)).toHaveCount(1)
  await page.getByText(idea).click()
  await page.getByRole('button', { name: 'Edit draft' }).click()
  await expect(page.getByRole('dialog', { name: 'Compose' }).getByLabel('Message')).toHaveValue('More words')
})
