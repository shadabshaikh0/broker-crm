import { beforeAll, describe, expect, it, vi } from 'vitest'

// A stand-in for our server and for the few Google calls the app makes.
// Photos on "this phone", in place of IndexedDB.
const phone = new Map<string, Blob>()
vi.mock('../photos', () => ({
  getPhoto: async (id: string) => phone.get(id),
  putPhoto: async (id: string, blob: Blob) => void phone.set(id, blob),
  clearPhotos: async () => phone.clear(),
}))
const drive = new Map<string, { name: string; data: string; binned?: boolean }>()
let uploadsFail = false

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
  if (url.includes('/upload/drive/v3/files')) {
    if (uploadsFail) return reply({ error: { message: 'Drive is full' } }, 400)
    const text = await (init!.body as Blob).text()
    const name = /"name":"([^"]+)"/.exec(text)![1]
    drive.set(`f-${name}`, { name, data: text.split('image/jpeg\r\n\r\n')[1].split('\r\n--')[0] })
    return reply({ id: `f-${name}` })
  }
  if (url.includes('alt=media')) return new Response(drive.get(url.split('/files/')[1].split('?')[0])!.data)
  if (init?.method === 'PATCH') return (drive.get(url.split('/files/')[1])!.binned = true, reply({}))
  if (url.includes('brokerCrm'))
    return reply({ files: [...drive].filter(([, f]) => !f.binned).map(([id, f]) => ({ id, name: f.name })) })
  if (url.includes("name='Broker CRM photos'")) return reply({ files: [] })
  if (url.endsWith('/drive/v3/files')) return reply({ id: 'folder' })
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
  const flatNamed = (name: string) => store.getDb().properties.find((p) => p.name === name)!
  const photo = (text: string) => new Blob([text], { type: 'image/jpeg' })

  it('uploads a new photo and reports a failure without losing it', async () => {
    phone.set('p1', photo('kitchen'))
    uploadsFail = true
    store.saveProperty({ ...flatNamed('Maple Nest'), photoIds: ['p1'] })
    await settle()
    expect(drive.size).toBe(0)
    uploadsFail = false
    await sync.retry()
    expect(drive.get('f-p1')!.data).toBe('kitchen')
  })
  it('brings photos back on a phone that lost them, without removing any', async () => {
    phone.clear()
    await sync.loadFromSheet()
    expect(await phone.get('p1')!.text()).toBe('kitchen')
    expect(drive.get('f-p1')!.binned).toBeUndefined()
  })
  it('bins a photo only once the broker removes it', async () => {
    store.saveProperty({ ...flatNamed('Maple Nest'), photoIds: [] })
    phone.delete('p1')
    await settle()
    expect(drive.get('f-p1')!.binned).toBe(true)
  })
  it('stays signed in when the latest change cannot be saved', async () => {
    expired = true
    addFlat('Unsaved Flat')
    await sync.signOut()
    expect(store.getDb().properties.map((p) => p.name)).toContain('Unsaved Flat')
    expired = false
    await open('asha')
    await sync.retry()
    expect(sheetText()).toContain('Unsaved Flat')
  })
  it('saves, clears the phone, and brings everything back on the next sign-in', async () => {
    phone.set('p2', photo('hall'))
    store.saveProperty({ ...flatNamed('Maple Nest'), photoIds: ['p2'] })
    store.saveSettings({ ...store.getDb().settings, brokerName: 'Asha' })
    const names = store.getDb().properties.map((p) => p.name).sort()
    // Signing out straight away, before the delayed save has run.
    await sync.signOut()
    expect(store.getDb().properties).toEqual([])
    expect(store.getDb().settings.brokerName).toBe('')
    expect(phone.size).toBe(0)
    expect(drive.get('f-p2')!.binned).toBeUndefined()
    await settle()
    expect(sheetText()).toContain('Maple Nest')
    await open('asha')
    expect(store.getDb().properties.map((p) => p.name).sort()).toEqual(names)
    expect(store.getDb().settings.brokerName).toBe('Asha')
    expect(await phone.get('p2')!.text()).toBe('hall')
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
