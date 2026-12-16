export function parseTsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let started = false
  const body = text.replace(/\r\n?/g, '\n')
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') { cell += '"'; i += 1 }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '' && !started) { quoted = true; started = true }
    else if (ch === '\t') { row.push(cell); cell = ''; started = false }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; started = false }
    else { cell += ch; started = true }
  }
  if (cell !== '' || row.length > 0 || started) { row.push(cell); rows.push(row) }
  return rows
}

export function toTsv(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map((cell) => (/[\t\n"]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join('\t')).join('\n')
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function htmlRows(html: string): string[][] | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const table = doc.getElementsByTagName('table')[0]
  if (!table) return null
  const rows: string[][] = []
  for (const tr of Array.from(table.rows)) {
    const row: string[] = []
    for (const td of Array.from(tr.cells)) {
      for (const br of Array.from(td.getElementsByTagName('br'))) br.replaceWith('\n')
      row.push((td.textContent ?? '').replace(/\u00a0/g, ' ').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/^\s+|\s+$/g, ''))
      for (let extra = 1; extra < td.colSpan; extra++) row.push('')
    }
    rows.push(row)
  }
  return rows
}

export function internalPayload(html: string): string | null {
  const match = /data-acloud-sheets="([^"]*)"/.exec(html)
  if (!match) return null
  return (match[1] ?? '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
}
