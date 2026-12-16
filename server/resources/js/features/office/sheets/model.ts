export type SheetsModel = { kind: 'spreadsheet' }
export type SheetsChange = { sheets: readonly string[] }

export const mergeSheetsChange = (earlier: SheetsChange, later: SheetsChange): SheetsChange => ({ sheets: [...earlier.sheets, ...later.sheets] })
