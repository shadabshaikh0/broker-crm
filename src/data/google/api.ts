import { TAB_NAMES, type Tabs } from '@/domain/sheet'

const FILE_NAME = 'Broker CRM data'
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets'

export class GoogleError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

async function call<T>(token: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new GoogleError(res.status, (await res.json().catch(() => null))?.error?.message ?? res.statusText)
  return res.json() as Promise<T>
}

/** With the drive.file permission, only files this app created are visible. */
export async function findSheet(token: string): Promise<string | undefined> {
  const q = `name='${FILE_NAME}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
  const url = `https://www.googleapis.com/drive/v3/files?orderBy=modifiedTime desc&fields=files(id)&q=${encodeURIComponent(q)}`
  return (await call<{ files: { id: string }[] }>(token, url)).files[0]?.id
}

export async function createSheet(token: string): Promise<string> {
  const sheets = [...TAB_NAMES, 'Sync'].map((title) => ({ properties: { title } }))
  return (await call<{ spreadsheetId: string }>(token, SHEETS, { properties: { title: FILE_NAME }, sheets })).spreadsheetId
}

/** A stamp written together with the data, used to notice changes made by another device. */
export async function readStamp(token: string, id: string): Promise<string> {
  const res = await call<{ values?: string[][] }>(token, `${SHEETS}/${id}/values/Sync!A1`)
  return res.values?.[0]?.[0] ?? ''
}

export async function readTabs(token: string, id: string): Promise<Tabs> {
  const query = TAB_NAMES.map((n) => `ranges=${encodeURIComponent(`'${n}'`)}`).join('&')
  const res = await call<{ valueRanges: { values?: Tabs[string] }[] }>(
    token, `${SHEETS}/${id}/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&${query}`,
  )
  return Object.fromEntries(TAB_NAMES.map((n, i) => [n, res.valueRanges[i]?.values ?? []]))
}

/** Replaces every tab in one request, so a failure changes nothing. Values are stored as text, never formulas. */
export async function writeTabs(token: string, id: string, tabs: Tabs, stamp: string) {
  const all: Tabs = { ...tabs, Sync: [[stamp]] }
  const meta = await call<{ sheets: { properties: { sheetId: number; title: string } }[] }>(
    token, `${SHEETS}/${id}?fields=sheets.properties(sheetId,title)`,
  )
  const ids = new Map(meta.sheets.map((s) => [s.properties.title, s.properties.sheetId]))
  let nextId = Math.max(0, ...ids.values())
  const requests = Object.entries(all).flatMap(([title, rows]) => {
    const existing = ids.get(title)
    const sheetId = existing ?? ++nextId
    const gridProperties = {
      rowCount: Math.max(rows.length, 2),
      columnCount: rows[0].length,
      frozenRowCount: title === 'Sync' ? 0 : 1,
    }
    return [
      existing === undefined
        ? { addSheet: { properties: { sheetId, title, gridProperties } } }
        : { updateSheetProperties: { properties: { sheetId, gridProperties }, fields: 'gridProperties(rowCount,columnCount,frozenRowCount)' } },
      {
        updateCells: {
          range: { sheetId },
          fields: 'userEnteredValue',
          rows: rows.map((row) => ({
            values: row.map((v) => ({ userEnteredValue: typeof v === 'number' ? { numberValue: v } : { stringValue: v } })),
          })),
        },
      },
    ]
  })
  await call(token, `${SHEETS}/${id}:batchUpdate`, { requests })
}
