import { TAB_NAMES, type Tabs } from '@/domain/sheet'

const FILE_NAME = 'BrokerNote data'
/** What the files were called before the app was renamed. They are still found and used. */
const OLD_FILE_NAME = 'Broker CRM data'
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets'

export class GoogleError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

async function send(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new GoogleError(res.status, (await res.json().catch(() => null))?.error?.message ?? res.statusText)
  return res
}

async function call<T>(token: string, url: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  const init: RequestInit = body
    ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : { method }
  return (await send(token, url, init)).json() as Promise<T>
}

/** With the drive.file permission, only files this app created are visible. */
export async function findSheet(token: string): Promise<string | undefined> {
  const q = `(name='${FILE_NAME}' or name='${OLD_FILE_NAME}') and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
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

const DRIVE = 'https://www.googleapis.com/drive/v3/files'
const FOLDER_NAME = 'BrokerNote photos'
const OLD_FOLDER_NAME = 'Broker CRM photos'
const FOLDER = 'application/vnd.google-apps.folder'
/** Marks the files this app uploaded as photos. */
const MARK = { brokerCrm: 'photo' }

const search = (q: string) => `${DRIVE}?pageSize=1000&fields=nextPageToken,files(id,name)&q=${encodeURIComponent(q)}`

/** Photo id to Drive file id. */
export async function listPhotos(token: string): Promise<Map<string, string>> {
  const found = new Map<string, string>()
  let page = ''
  do {
    const res = await call<{ files: { id: string; name: string }[]; nextPageToken?: string }>(
      token, `${search("appProperties has { key='brokerCrm' and value='photo' } and trashed=false")}${page}`,
    )
    res.files.forEach((f) => found.set(f.name, f.id))
    page = res.nextPageToken ? `&pageToken=${encodeURIComponent(res.nextPageToken)}` : ''
  } while (page)
  return found
}

export async function photoFolder(token: string): Promise<string> {
  const q = `(name='${FOLDER_NAME}' or name='${OLD_FOLDER_NAME}') and mimeType='${FOLDER}' and trashed=false`
  const found = (await call<{ files: { id: string }[] }>(token, search(q))).files[0]
  return found?.id ?? (await call<{ id: string }>(token, DRIVE, { name: FOLDER_NAME, mimeType: FOLDER })).id
}

export async function uploadPhoto(token: string, folder: string, name: string, photo: Blob) {
  const edge = `crm-${crypto.randomUUID()}`
  const type = photo.type || 'image/jpeg'
  const details = JSON.stringify({ name, parents: [folder], appProperties: MARK })
  const body = new Blob([
    `--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${details}\r\n`,
    `--${edge}\r\nContent-Type: ${type}\r\n\r\n`, photo, `\r\n--${edge}--`,
  ])
  await send(token, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${edge}` }, body,
  })
}

export const downloadPhoto = async (token: string, fileId: string) =>
  (await send(token, `${DRIVE}/${fileId}?alt=media`)).blob()

/** To the Drive bin, where the broker can get it back for 30 days. */
export const binPhoto = (token: string, fileId: string) => call(token, `${DRIVE}/${fileId}`, { trashed: true }, 'PATCH')
