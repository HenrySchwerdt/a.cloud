import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const ROOT = resolve(import.meta.dirname, '../..')
const SHOTS = resolve(ROOT, '../artifacts/ui/gallery')
const BASE = 'http://127.0.0.1:4041'

test.use({ storageState: { cookies: [], origins: [] }, baseURL: BASE })
test.describe.configure({ mode: 'serial' })

let preview: ChildProcess | null = null

test.beforeAll(async () => {
  execFileSync('pnpm', ['exec', 'vite', 'build', '-c', 'vite.gallery.config.ts'], { cwd: ROOT, stdio: 'ignore' })
  preview = spawn('pnpm', ['exec', 'vite', 'preview', '-c', 'vite.gallery.config.ts', '--bypass-lock'], { cwd: ROOT, stdio: 'ignore' })
  await expect.poll(async () => (await fetch(`${BASE}/gallery.html`).catch(() => null))?.ok ?? false, { timeout: 30_000 }).toBe(true)
  mkdirSync(SHOTS, { recursive: true })
})

test.afterAll(() => {
  preview?.kill()
})

async function unreadable(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()
  return results.violations.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.html.slice(0, 160)}`))
}

for (const theme of ['light', 'dark'] as const) {
  for (const density of ['dense', 'touch'] as const) {
    for (const lang of ['en', 'de'] as const) {
      test(`every state is readable and shown: ${theme}, ${density}, ${lang}`, async ({ browser }) => {
        const context = await browser.newContext({ baseURL: BASE, viewport: { width: 1200, height: 900 }, hasTouch: density === 'touch', isMobile: density === 'touch', colorScheme: theme })
        const page = await context.newPage()
        await page.goto(`/gallery.html?theme=${theme}&density=${density}&lang=${lang}`)
        await expect(page.locator('[data-demo]').first()).toBeVisible()
        expect(await unreadable(page), 'resting states').toEqual([])
        await page.screenshot({ path: `${SHOTS}/gallery-${theme}-${density}-${lang}.png`, fullPage: true })
        const names = await page.locator('[data-demo]').evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-demo') ?? ''))
        for (const name of names) {
          const trigger = page.locator(`[data-demo="${name}"] button[aria-haspopup], [data-demo="${name}"] button[aria-label="Colours"], [data-demo="${name}"] button[aria-label="Table size"]`).first()
          if ((await trigger.count()) === 0) continue
          await trigger.click()
          await page.waitForTimeout(250)
          expect(await unreadable(page), `${name} open`).toEqual([])
          await page.screenshot({ path: `${SHOTS}/${name.toLowerCase().replace(/ /g, '-')}-${theme}-${density}-${lang}.png` })
          await page.keyboard.press('Escape')
          await page.waitForTimeout(150)
        }
        await context.close()
      })
    }
  }
}
