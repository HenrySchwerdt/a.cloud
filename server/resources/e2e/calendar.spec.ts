import { expect, test, type Browser, type Page } from '@playwright/test'
import { ADMIN, signIn, unique } from './helpers'

test.skip(process.env.E2E_REAL !== '1', 'needs the real server')
test.use({ locale: 'en-US', timezoneId: 'Europe/Berlin' })

const HOUR_HEIGHT = 48

type Wire = { id: string; uid: string; calendarId: string; title: string; start: string; sequence: number; recurrenceRules: unknown[]; recurrenceOverrides: Record<string, unknown> }

async function token(page: Page): Promise<string> {
  const cookie = (await page.context().cookies()).find((entry) => entry.name === 'XSRF-TOKEN')
  if (!cookie) throw new Error('no XSRF cookie')
  return decodeURIComponent(cookie.value)
}

async function headers(page: Page): Promise<Record<string, string>> {
  return { Accept: 'application/json', 'X-XSRF-TOKEN': await token(page) }
}

async function calendarId(page: Page): Promise<string> {
  const listed: Array<{ id: string }> = await (await page.request.get('/calendar/calendars', { headers: await headers(page) })).json()
  const first = listed[0]
  if (first) return first.id
  const created = await page.request.post('/calendar/calendars', { data: { name: 'Personal', color: '#039be5', timeZone: null }, headers: await headers(page) })
  expect(created.ok()).toBe(true)
  const made: { id: string } = await created.json()
  return made.id
}

function mondayOfThisWeek(): string {
  const now = new Date()
  const monday = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)))
  return monday.toISOString().slice(0, 10)
}

async function createEvent(page: Page, title: string, day: string, repeat: boolean): Promise<void> {
  const fields = {
    title, description: '', location: '', start: `${day}T10:00:00`, timeZone: 'Europe/Berlin', duration: 'PT1H', showWithoutTime: false, status: 'confirmed', freeBusyStatus: 'busy', privacy: 'public', color: null,
    participants: {}, links: {}, alerts: [], kind: 'event', bufferBefore: 0, bufferAfter: 0,
  }
  const response = await page.request.post('/calendar/events', { data: { calendarId: await calendarId(page), fields, recurrenceRules: repeat ? [{ frequency: 'daily', count: 10 }] : [] }, headers: await headers(page) })
  expect(response.status(), await response.text()).toBeLessThan(300)
}

async function stored(page: Page, title: string): Promise<Wire[]> {
  const from = Date.now() - 60 * 86_400_000
  const to = Date.now() + 60 * 86_400_000
  const range: { events: Wire[] } = await (await page.request.get(`/calendar/events?from=${from}&to=${to}`, { headers: await headers(page) })).json()
  return range.events.filter((event) => event.title === title)
}

async function openCalendar(page: Page): Promise<void> {
  await page.goto('/calendar')
  await expect(page.locator('[role=gridcell][data-day]').first()).toBeVisible()
}

async function dragEvent(page: Page, title: string, dayOffset: number, hours: number): Promise<void> {
  const block = page.locator('[data-occ]', { hasText: title }).first()
  const box = await block.boundingBox()
  if (!box) throw new Error('event not visible')
  const x = box.x + box.width / 2
  const y = box.y + 14
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dayOffset * box.width, y + hours * HOUR_HEIGHT, { steps: 10 })
  await page.mouse.up()
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test('create by dragging, then reload keeps it and a second browser sees it', async ({ page, browser }) => {
  const title = unique('Planung')
  await openCalendar(page)
  const cell = page.locator('[role=gridcell][data-day]').nth(3)
  const box = await cell.boundingBox()
  if (!box) throw new Error('no day column')
  const x = box.x + box.width / 2
  await page.mouse.move(x, box.y + 14.5 * HOUR_HEIGHT)
  await page.mouse.down()
  await page.mouse.move(x, box.y + 16 * HOUR_HEIGHT, { steps: 8 })
  await page.mouse.up()
  await page.keyboard.type(title)
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-occ]', { hasText: title })).toBeVisible()
  await expect.poll(async () => (await stored(page, title)).length).toBe(1)
  await page.reload()
  await expect(page.locator('[data-occ]', { hasText: title })).toBeVisible()
  await seenBySecondBrowser(browser, title)
})

async function seenBySecondBrowser(browser: Browser, title: string): Promise<void> {
  const context = await browser.newContext({ locale: 'en-US', timezoneId: 'Europe/Berlin' })
  const other = await context.newPage()
  await other.goto('/login')
  await other.getByLabel('Username or email').fill(ADMIN.login)
  await other.getByLabel('Password', { exact: true }).fill(ADMIN.password)
  await other.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(other).toHaveURL(/\/files/)
  await openCalendar(other)
  await expect(other.locator('[data-occ]', { hasText: title })).toBeVisible()
  await context.close()
}

test('moving a single event, undo and redo', async ({ page }) => {
  const title = unique('Einzeln')
  await createEvent(page, title, mondayOfThisWeek(), false)
  await openCalendar(page)
  const before = (await stored(page, title))[0]
  if (!before) throw new Error('missing')
  await dragEvent(page, title, 1, 2)
  await expect.poll(async () => (await stored(page, title))[0]?.start).not.toBe(before.start)
  const moved = (await stored(page, title))[0]?.start
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await stored(page, title))[0]?.start).toBe(before.start)
  await page.keyboard.press('Control+Shift+z')
  await expect.poll(async () => (await stored(page, title))[0]?.start).toBe(moved)
})

test('editing a series: this event, this and following, all events', async ({ page }) => {
  const title = unique('Serie')
  await createEvent(page, title, mondayOfThisWeek(), true)
  await openCalendar(page)
  await dragEvent(page, title, 0, 2)
  await page.getByRole('radio', { name: 'This event' }).check()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect.poll(async () => Object.keys((await stored(page, title))[0]?.recurrenceOverrides ?? {}).length).toBe(1)

  await dragEvent(page, title, 0, 1)
  await page.getByRole('radio', { name: 'This and following events' }).check()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect.poll(async () => (await stored(page, title)).length).toBe(2)

  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await stored(page, title)).length).toBe(1)

  await dragEvent(page, title, 0, 1)
  await page.getByRole('radio', { name: 'All events' }).check()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect.poll(async () => (await stored(page, title))[0]?.start).not.toBe(`${mondayOfThisWeek()}T10:00:00`)
})

test('an undo is refused when somebody else changed the event meanwhile', async ({ page, browser }) => {
  const title = unique('Streit')
  await createEvent(page, title, mondayOfThisWeek(), false)
  await openCalendar(page)
  await dragEvent(page, title, 1, 1)
  await expect.poll(async () => (await stored(page, title))[0]?.sequence).toBeGreaterThan(0)
  const context = await browser.newContext({ locale: 'en-US', timezoneId: 'Europe/Berlin' })
  const other = await context.newPage()
  await other.goto('/login')
  await other.getByLabel('Username or email').fill(ADMIN.login)
  await other.getByLabel('Password', { exact: true }).fill(ADMIN.password)
  await other.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(other).toHaveURL(/\/files/)
  const current = (await stored(other, title))[0]
  if (!current) throw new Error('missing')
  const changed = await other.request.put(`/calendar/calendars/${encodeURIComponent(current.calendarId)}/events/${encodeURIComponent(current.uid)}`, {
    data: { scope: 'all', patch: { title: `${title} extern` }, expectedSequence: current.sequence },
    headers: await headers(other),
  })
  expect(changed.ok()).toBe(true)
  await context.close()
  await page.keyboard.press('Control+z')
  await expect(page.getByText('Somebody changed this event meanwhile')).toBeVisible()
})
