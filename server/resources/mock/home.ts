import { toEntry, visibleTo } from './entries.ts'
import type { Store, User } from './store.ts'

const MINUTE = 60_000

function at(hour: number, minute: number): number {
  const date = new Date()
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

function today() {
  const items = [
    { id: 'h1', title: 'Standup Team Nordlicht', startMs: at(9, 0), endMs: at(9, 30), allDay: false, location: 'Raum Elbe', joinUrl: null, color: '#039be5' },
    { id: 'h2', title: 'Abstimmung Kundentag 2027', startMs: at(10, 30), endMs: at(11, 30), allDay: false, location: 'Videokonferenz', joinUrl: 'https://meet.example.test/kundentag', color: '#0b8043' },
    { id: 'h3', title: 'Mittagessen mit Clara', startMs: at(12, 0), endMs: at(13, 0), allDay: false, location: 'Kantine', joinUrl: null, color: '#3f51b5' },
    { id: 'h4', title: 'Angebot Müller GmbH durchgehen', startMs: at(14, 30), endMs: at(15, 30), allDay: false, location: 'Besprechungsraum 2', joinUrl: null, color: '#f4511e' },
    { id: 'h5', title: 'Sprint-Review', startMs: at(16, 30), endMs: at(17, 15), allDay: false, location: '', joinUrl: 'https://meet.example.test/review', color: '#8e24aa' },
  ]
  return { day: 'today', items }
}

function waiting(now: number) {
  return [
    { kind: 'invitation', id: 'w1', eventId: 'ev-9', title: 'Planung Sommerfest', startMs: now + 26 * 60 * MINUTE, organizer: 'Jonas Brandt' },
    { kind: 'shared', id: 'w2', fileId: 12, name: 'Preisliste 2027.xlsx', by: 'Lea Hoffmann', at: Math.floor(now / 1000) - 3600, isDir: false },
    { kind: 'notice', id: 'w3', noticeKind: 'new_device', details: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1', address: '84.130.12.5' }, at: Math.floor(now / 1000) - 7200 },
  ]
}

export function homeOf(store: Store, user: User, state: string, now: number) {
  const german: Record<string, string> = { 'Q3 report.pdf': 'Quartalsbericht Q3.pdf', 'Budget 2027.csv': 'Budget 2027.xlsx', 'Meeting notes.txt': 'Besprechungsnotizen.docx', 'Roadmap.pptx': 'Roadmap Kundentag.pptx', 'Cover.svg': 'Titelbild Sommerfest.jpg', 'Forecast.xlsx': 'Prognose 2027.xlsx', 'Handbook.md': 'Mitarbeiterhandbuch.pdf', 'NDA Acme.pdf': 'Vertraulichkeitsvereinbarung.pdf' }
  const recent = visibleTo(store, user)
    .filter((node) => !node.isDir && node.generated !== true && german[node.name] !== undefined)
    .sort((a, b) => b.modifiedAt - a.modifiedAt)
    .slice(0, 8)
    .map((node) => ({ ...toEntry(store, user, node), name: german[node.name] ?? node.name }))
  if (state === 'new') return {}
  if (state === 'free') return { events: { day: 'tomorrow', items: today().items.slice(1, 3).map((event) => ({ ...event, startMs: event.startMs + 24 * 60 * MINUTE, endMs: event.endMs + 24 * 60 * MINUTE })) }, recent }
  const base = { events: today(), waiting: waiting(now), recent }
  if (state === 'admin') return { ...base, notes: [{ kind: 'backup_old', details: { days: '9' } }] }
  return base
}
