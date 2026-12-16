import { chromium, type Page } from '@playwright/test'

const base = process.env.BASE ?? 'http://127.0.0.1:4010'
const out = process.env.OUT ?? '../artifacts/ui/wip'
const sizes = [
  { name: '1440', width: 1440, height: 900 },
  { name: '768', width: 768, height: 1024 },
  { name: '375', width: 375, height: 812 },
]
const themes = ['light', 'dark'] as const
const only = process.env.ONLY?.split(',')

type Shot = { name: string; path: string; prepare?: (page: Page) => Promise<void> }

const shots: Shot[] = [
  { name: 'files-list', path: '/files' },
  { name: 'files-grid', path: '/files/folders/9', prepare: async (page) => { await page.getByRole('button', { name: 'Grid layout' }).click() } },
  { name: 'files-selected', path: '/files', prepare: async (page) => { await page.getByRole('row', { name: /Documents/ }).click() } },
  { name: 'details', path: '/files/folders/2?panel=details' },
  { name: 'recent', path: '/files/recent' },
  { name: 'trash-empty', path: '/files/trash' },
  { name: 'share', path: '/files/folders/2', prepare: async (page) => { await page.getByRole('row', { name: /Q3 report/ }).click(); await page.getByRole('button', { name: 'Share' }).first().click(); await page.getByRole('dialog').waitFor() } },
  { name: 'account', path: '/account' },
  { name: 'apps', path: '/account/apps' },
  { name: 'admin-home', path: '/admin' },
  { name: 'admin-users', path: '/admin/users' },
  { name: 'admin-groups', path: '/admin/groups' },
]

async function main() {
  await fetch(`${base}/__mock/reset`, { method: 'POST' })
  const browser = await chromium.launch()
  for (const size of sizes) {
    for (const theme of themes) {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, colorScheme: theme, locale: 'en-US' })
      const page = await context.newPage()
      page.setDefaultTimeout(8000)
      await page.goto(`${base}/login`)
      await page.screenshot({ path: `${out}/login-${size.name}-${theme}.png` })
      await page.getByLabel('Username or email').fill('anna')
      await page.getByLabel('Password').fill('admin')
      await page.getByRole('button', { name: 'Sign in' }).click()
      await page.waitForURL('**/files')
      for (const shot of shots) {
        if (only && !only.includes(shot.name)) continue
        await page.evaluate(() => localStorage.removeItem('acloud.layout'))
        await page.goto(`${base}${shot.path}`)
        await page.waitForLoadState('load')
        await page.locator('#app').waitFor()
        await shot.prepare?.(page)
        await page.waitForTimeout(350)
        await page.screenshot({ path: `${out}/${shot.name}-${size.name}-${theme}.png` })
      }
      await context.close()
    }
  }
  await browser.close()
}

void main()
