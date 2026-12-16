import type { enSheets } from '../en/sheets'

export const deSheets: Record<keyof typeof enSheets, string> = {
  'sheets.fmt.auto': 'Automatisch',
  'sheets.fmt.text': 'Nur Text',
  'sheets.fmt.number': 'Zahl',
  'sheets.fmt.percent': 'Prozent',
  'sheets.fmt.scientific': 'Wissenschaftlich',
  'sheets.fmt.currency': 'Währung',
  'sheets.fmt.currencyRounded': 'Währung (gerundet)',
  'sheets.fmt.date': 'Datum',
  'sheets.fmt.time': 'Uhrzeit',
  'sheets.fmt.dateTime': 'Datum und Uhrzeit',
  'sheets.hint.functions': 'Funktionen',
  'sheets.cell.input': 'Zelleingabe',
  'sheets.status.sum': 'Summe: {value}',
  'sheets.status.average': 'Durchschnitt: {value}',
  'sheets.status.count': 'Anzahl: {value}',
  'sheets.status.countNumbers': 'Anzahl Zahlen: {value}',
  'sheets.status.min': 'Minimum: {value}',
  'sheets.status.max': 'Maximum: {value}',
  'sheets.status.explore': 'Zusammenfassung der Auswahl',
  'sheets.status.cells': '{n} Zellen ausgewählt',
}
