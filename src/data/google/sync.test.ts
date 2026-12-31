import { beforeAll, describe, expect, it, vi } from 'vitest'

// A stand-in for our server and for the few Google calls the app makes.
let file: string | undefined
let tabs: Record<string, unknown[][]> = {}
let writes = 0
let expired = false
let renewals = 0
/** Who the server's cookie says is signed in. */
let user: string | undefined

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
async function google(input: string, init?: RequestInit) {
  const url = decodeURIComponent(input)
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  if (url === '/api/auth/logout') return json({ ok: true }, 200)
  if (url === '/api/auth/token') {
    if (!user) return json({ error: 'signed_out' }, 401)
    renewals++
    return json({ token: `token-${user}`, expiresIn: 3600, sub: user, email: `${user}@example.test` })
  }
  if (expired) return reply({ error: { message: 'expired' } }, 401)
  if (url.includes('/drive/v3/files')) return reply({ files: file ? [{ id: file }] : [] })
  if (url.endsWith('/v4/spreadsheets')) return reply({ spreadsheetId: (file = 'sheet1') })
  if (url.includes('/values/Sync!A1')) return reply({ values: tabs.Sync })
  if (url.includes('values:batchGet'))
    return reply({ valueRanges: ['Leads', 'Flats', 'Follow-ups', 'Messages', 'Settings'].map((n) => ({ values: tabs[n] })) })
  if (url.includes('fields=sheets')) return reply({ sheets: [] })
  if (url.endsWith(':batchUpdate')) {
    writes++
    const titles: Record<number, string> = {}
    for (const r of JSON.parse(init!.body as string).requests) {
      if (r.addSheet) titles[r.addSheet.properties.sheetId] = r.addSheet.properties.title
      if (r.updateCells)
        tabs[titles[r.updateCells.range.sheetId]] = r.updateCells.rows.map((row: any) =>
          row.values.map((v: any) => v.userEnteredValue.stringValue ?? v.userEnteredValue.numberValue))
    }
    return reply({})
  }
  return reply({ error: { message: `unexpected ${url}` } }, 400)
}

const stored = new Map<string, string>()
let sync: typeof import('./sync')
let store: typeof import('../store')
/** What happens when the app is opened while this person is signed in. */
async function open(id: string) {
  user = id
  await sync.retry()
  await settle()
}
const settle = () => vi.advanceTimersByTimeAsync(2000)

beforeAll(async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', google)
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener() {} })
  vi.stubGlobal('location', { search: '' })
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
  })
  store = await import('../store')
  sync = await import('./sync')
  sync.startSync()
  await settle()
})

const addFlat = (name: string) =>
  store.saveProperty({ name, transaction: 'buy', propertyType: 'apartment', city: 'Pune', locality: 'NIBM', bhk: 2, price: 1, status: 'available' })
const sheetText = () => JSON.stringify(tabs)

// The steps build on each other, like one broker's session.
describe('sheet sync', () => {
  it('creates an empty sheet without the sample data', async () => {
    await open('asha')
    await sync.createMySheet(false)
    expect(file).toBe('sheet1')
    expect(sheetText()).not.toContain('Green Heights')
  })
  it('writes after every save', async () => {
    const before = writes
    addFlat('Maple Nest')
    await settle()
    expect(writes).toBe(before + 1)
    expect(sheetText()).toContain('Maple Nest')
  })
  it('does not overwrite a sheet another device changed', async () => {
    tabs.Sync = [['another-device']]
    const before = writes
    addFlat('Second Flat')
    await settle()
    expect(writes).toBe(before)
    await sync.loadFromSheet()
    expect(store.getDb().properties.map((p) => p.name)).toEqual(['Maple Nest'])
  })
  it('keeps the change on the device when Google access ends', async () => {
    expired = true
    const before = writes
    addFlat('Third Flat')
    await settle()
    expect(writes).toBe(before)
    expect(store.getDb().properties.map((p) => p.name)).toContain('Third Flat')
    expired = false
    await sync.retry()
    expect(sheetText()).toContain('Third Flat')
  })
  it('stays signed in after an hour without asking the broker', async () => {
    await vi.advanceTimersByTimeAsync(3 * 60 * 60_000)
    const before = renewals
    addFlat('Fourth Flat')
    await settle()
    expect(renewals).toBe(before + 1)
    expect(sheetText()).toContain('Fourth Flat')
  })
  it('never gives one broker the other broker’s records', async () => {
    await sync.signOut()
    user = undefined
    file = undefined
    tabs = {}
    await open('bala')
    expect(store.getDb().properties).toEqual([])
    await sync.createMySheet(true)
    expect(sheetText()).not.toContain('Maple Nest')
  })
})
