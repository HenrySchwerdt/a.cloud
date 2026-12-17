import { writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

test.skip(process.env.E2E_REAL !== '1', 'needs the real server')
test.use({ locale: 'en-US', timezoneId: 'Europe/Berlin' })

async function openCalendar(page: import('@playwright/test').Page): Promise<void> {
  await signIn(page)
  await page.goto('/calendar')
  await expect(page.getByRole('button', { name: 'Today' })).toBeVisible()
}

test('the year view shows twelve months and a day opens the day view', async ({ page }) => {
  await openCalendar(page)
  await page.getByRole('radio', { name: 'Year' }).click()
  await expect(page.getByRole('group', { name: 'Year overview' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Year overview' }).locator('section')).toHaveCount(12)
  await page.getByRole('group', { name: 'Year overview' }).getByRole('button', { name: /^Open / }).first().waitFor()
  await page.getByRole('group', { name: 'Year overview' }).locator('[aria-current=date]').click()
  await expect(page.getByRole('radio', { name: 'Day', exact: true })).toBeChecked()
})

test('settings hide the weekend columns of the month view and survive a reload', async ({ page }) => {
  await openCalendar(page)
  await page.getByRole('radio', { name: 'Month' }).click()
  await expect(page.getByRole('columnheader')).toHaveCount(7)
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Settings…' }).click()
  await page.getByLabel('Show weekends').click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('columnheader')).toHaveCount(5)
  await page.reload()
  await page.getByRole('radio', { name: 'Month' }).click()
  await expect(page.getByRole('columnheader')).toHaveCount(5)
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Settings…' }).click()
  await page.getByLabel('Show weekends').click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('columnheader')).toHaveCount(7)
})

test('a subscription to a private address is refused and an ics file can be imported', async ({ page }) => {
  await openCalendar(page)
  await page.getByRole('button', { name: 'Add calendar' }).click()
  await page.getByText('Subscribe to link').click()
  await page.getByLabel('Name').fill('Feed')
  await page.getByLabel('Calendar link').fill('https://127.0.0.1/feed.ics')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('This address cannot be used')).toBeVisible()
  await page.keyboard.press('Escape')

  const title = `Imported ${Date.now().toString(36)}`
  const start = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '')
  writeFileSync('/tmp/e2e-import.ics', `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:${title.replaceAll(' ', '-')}@test\r\nDTSTAMP:20260101T000000Z\r\nDTSTART;VALUE=DATE:${start}\r\nSUMMARY:${title}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`)
  await page.getByRole('button', { name: /^Options for / }).first().click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('menuitem', { name: 'Import .ics file' }).click()
  await (await chooser).setFiles('/tmp/e2e-import.ics')
  await expect(page.getByText(/Imported 1 new/)).toBeVisible()
  await page.getByRole('radio', { name: 'Schedule' }).click()
  await expect(page.getByText(title)).toBeVisible()
})
