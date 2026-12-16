import type { Locale } from './formula'

const MONTHS = {
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}
const DAYS = {
  de: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
}
const EPOCH = Date.UTC(1899, 11, 30)
const DAY_MS = 86400000

export type Formatted = { text: string; color?: string }

export function serialToParts(serial: number) {
  const date = new Date(EPOCH + Math.floor(serial) * DAY_MS)
  const seconds = Math.round((serial - Math.floor(serial)) * 86400)
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate(), weekday: date.getUTCDay(), hour: Math.floor(seconds / 3600) % 24, minute: Math.floor(seconds / 60) % 60, second: seconds % 60 }
}

export function datePartsToSerial(year: number, month: number, day: number): number {
  return Math.round((Date.UTC(year, month, day) - EPOCH) / DAY_MS)
}

export function generalText(value: number, locale: Locale): string {
  if (!Number.isFinite(value)) return '#NUM!'
  const abs = Math.abs(value)
  const raw = abs !== 0 && (abs >= 1e11 || abs < 1e-9) ? value.toExponential(5).replace(/\.?0+e/, 'E').replace('E+', 'E+') : String(Number(value.toPrecision(10)))
  return locale === 'de' ? raw.replace('.', ',') : raw
}

const DATE_TOKEN = /\[\$[^\]]*\]|\[[^\]]*\]|"[^"]*"|\\.|_.|\*.|yyyy|yy|mmmmm|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|AM\/PM|am\/pm|A\/P|\.0+|./gi

function isDateFormat(code: string): boolean {
  return /(^|[^\\"_*])(y|d|h|s|m)/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) && !/^(General|@)$/i.test(code)
}

function formatDate(serial: number, code: string, locale: Locale): string {
  const p = serialToParts(serial)
  const tokens = code.match(DATE_TOKEN) ?? []
  const twelve = tokens.some((token) => /^(AM\/PM|A\/P)$/i.test(token))
  const pad = (n: number, w = 2) => String(n).padStart(w, '0')
  return tokens.map((token, index) => {
    const lower = token.toLowerCase()
    switch (lower) {
      case 'yyyy': return pad(p.year, 4)
      case 'yy': return pad(p.year % 100)
      case 'mmmmm': return (MONTHS[locale][p.month] ?? '').slice(0, 1)
      case 'mmmm': return MONTHS[locale][p.month] ?? ''
      case 'mmm': return (MONTHS[locale][p.month] ?? '').slice(0, 3)
      case 'dddd': return DAYS[locale][p.weekday] ?? ''
      case 'ddd': return (DAYS[locale][p.weekday] ?? '').slice(0, 3)
      case 'dd': return pad(p.day)
      case 'd': return String(p.day)
      case 'hh': return pad(twelve ? p.hour % 12 || 12 : p.hour)
      case 'h': return String(twelve ? p.hour % 12 || 12 : p.hour)
      case 'ss': return pad(p.second)
      case 's': return String(p.second)
      case 'am/pm': return p.hour < 12 ? 'AM' : 'PM'
      case 'a/p': return p.hour < 12 ? 'A' : 'P'
      case 'mm':
      case 'm': {
        const before = tokens.slice(0, index).reverse().find((t) => /^(h|hh|s|ss)$/i.test(t) || /^(yyyy|yy|d|dd)$/i.test(t))
        const after = tokens.slice(index + 1).find((t) => /^(s|ss)$/i.test(t) || /^(yyyy|yy|d|dd)$/i.test(t))
        const minute = /^(h|hh)$/i.test(before ?? '') || /^(s|ss)$/i.test(after ?? '') && !/^(yyyy|yy|d|dd)$/i.test(before ?? '')
        const value = minute ? p.minute : p.month + 1
        return lower === 'mm' ? pad(value) : String(value)
      }
      default:
        if (token.startsWith('"')) return token.slice(1, -1)
        if (token.startsWith('\\') || token.startsWith('_')) return token.startsWith('_') ? ' ' : token.slice(1)
        if (token.startsWith('[') || token.startsWith('*')) return ''
        return token
    }
  }).join('')
}

function group(digits: string, separator: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
}

function formatNumber(value: number, code: string, locale: Locale): string {
  const decimal = locale === 'de' ? ',' : '.'
  const thousands = locale === 'de' ? '.' : ','
  const stripped = code.replace(/\[\$([^\]-]*)[^\]]*\]/g, '"$1"').replace(/\[[^\]]*\]/g, '').replace(/_./g, ' ').replace(/\*./g, '')
  const percent = (stripped.match(/%/g) ?? []).length
  const scaled = value * Math.pow(100, percent > 0 ? 1 : 0)
  const body = /[0#?][0#?,.]*/.exec(stripped)
  if (!body) return stripped.replace(/"/g, '')
  const pattern = body[0]
  const scientific = /E[+-]0+/i.exec(stripped.slice(body.index + pattern.length))
  const [intPattern = '', fracPattern = ''] = pattern.replace(/,/g, '').split('.')
  const trailingCommas = /,+$/.exec(pattern.split('.')[0] ?? '')
  const divided = trailingCommas ? scaled / Math.pow(1000, trailingCommas[0].length) : scaled
  const useGrouping = pattern.includes(',') && !trailingCommas
  const decimals = fracPattern.length
  let fixed: string
  let exponent = ''
  if (scientific) {
    const exp = divided === 0 ? 0 : Math.floor(Math.log10(Math.abs(divided)))
    fixed = (Math.abs(divided) / Math.pow(10, exp)).toFixed(decimals)
    exponent = `E${exp < 0 ? '-' : '+'}${String(Math.abs(exp)).padStart(scientific[0].length - 2, '0')}`
  } else fixed = Math.abs(divided).toFixed(decimals)
  const [intPart = '0', fracPart = ''] = fixed.split('.')
  const minInt = (intPattern.match(/0/g) ?? []).length
  const intDigits = intPart.replace(/^0+/, '').padStart(minInt, '0')
  let frac = fracPart
  const optional = (fracPattern.match(/[#?]/g) ?? []).length
  for (let i = 0; i < optional && frac.endsWith('0') && frac.length > fracPattern.length - optional + 0 && (fracPattern[frac.length - 1] ?? '0') !== '0'; i++) frac = frac.slice(0, -1)
  const number = (useGrouping ? group(intDigits, thousands) : intDigits) + (frac ? decimal + frac : '') + exponent
  const sign = (divided < 0 && Number(fixed) !== 0 ? '-' : '')
  const before = stripped.slice(0, body.index).replace(/"/g, '')
  const after = stripped.slice(body.index + pattern.length + (scientific?.[0].length ?? 0)).replace(/"/g, '').replace(/\\(.)/g, '$1')
  return sign + before.replace(/\\(.)/g, '$1') + number + after
}

export function formatNumberValue(value: number, code: string | null | undefined, locale: Locale): Formatted {
  if (!code || /^general$/i.test(code)) return { text: generalText(value, locale) }
  const sections = code.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/)
  const section = value < 0 && sections.length > 1 ? sections[1] : value === 0 && sections.length > 2 ? sections[2] : sections[0]
  const source = section ?? code
  const color = /\[(Red|Rot)\]/i.test(source) ? '#d93025' : undefined
  const effective = value < 0 && sections.length > 1 ? Math.abs(value) : value
  const text = isDateFormat(source) ? formatDate(effective, source, locale) : source === '@' ? generalText(value, locale) : formatNumber(effective, source, locale)
  return color ? { text, color } : { text }
}

export function isDateCode(code: string | null | undefined): boolean {
  return code ? isDateFormat(code) : false
}
