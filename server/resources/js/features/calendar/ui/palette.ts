export type EventColor = { id: string; hex: string }

export const EVENT_COLORS: readonly EventColor[] = [
  { id: 'tomato', hex: '#d50000' },
  { id: 'flamingo', hex: '#e67c73' },
  { id: 'tangerine', hex: '#f4511e' },
  { id: 'banana', hex: '#f6bf26' },
  { id: 'sage', hex: '#33b679' },
  { id: 'basil', hex: '#0b8043' },
  { id: 'peacock', hex: '#039be5' },
  { id: 'blueberry', hex: '#3f51b5' },
  { id: 'lavender', hex: '#7986cb' },
  { id: 'grape', hex: '#8e24aa' },
  { id: 'graphite', hex: '#616161' },
]

export type Swatch = { fill: string; text: string; strong: string }

const WHITE = '#ffffff'
const INK = '#1f1f1f'

function channel(value: number): number {
  const s = value / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function toHex(values: readonly number[]): string {
  return `#${values.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
}

export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex)
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05)
}

const cache = new Map<string, Swatch>()

export function swatchFor(hex: string): Swatch {
  const known = cache.get(hex)
  if (known) return known
  let fill = hex
  let text = WHITE
  if (contrast(hex, INK) > contrast(hex, WHITE) && contrast(hex, WHITE) < 3.2) text = INK
  else {
    let guard = 0
    while (contrast(fill, WHITE) < 4.5 && guard < 40) {
      fill = toHex(rgb(fill).map((v) => v * 0.96))
      guard += 1
    }
  }
  const swatch: Swatch = { fill, text, strong: fill }
  cache.set(hex, swatch)
  return swatch
}

export const PERSON_HUES: readonly string[] = ['#1a73e8', '#e8710a', '#188038', '#a142f4', '#d93025', '#12b5cb']
