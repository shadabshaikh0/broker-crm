import { useSyncExternalStore } from 'react'
import { fromTabs, toTabs } from '@/domain/sheet'
import { clearPhotos, getPhoto, putPhoto } from '../photos'
import { getDb, markStarted, replaceData, startEmpty, subscribe, wipe } from '../store'
import {
  binPhoto, createSheet, downloadPhoto, findSheet, GoogleError, listPhotos, photoFolder, readStamp, readTabs,
  uploadPhoto, writeTabs,
} from './api'

export type Status =
  | 'signed_out' | 'working' | 'saved' | 'waiting' | 'offline'
  | 'reconnect' | 'first_time' | 'choose' | 'error'

export interface SyncState {
  /** False until the server says sign-in is set up. */
  enabled: boolean
  status: Status
  email?: string
  sheetId?: string
  message?: string
  /** Sign-out was stopped because something is not saved yet. */
  stuck?: boolean
}

let state: SyncState = { enabled: false, status: 'signed_out' }
const listeners = new Set<() => void>()
function show(next: Partial<SyncState>) {
  state = { ...state, message: undefined, stuck: false, ...next }
  listeners.forEach((l) => l())
}
export const useSync = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state)

// Remembered on this device
interface Link { owner: string; sheetId?: string; stamp: string; dirty: boolean; signedOut?: boolean
  /** Photo ids known to be in Drive. */
  photos?: string[] }
const read = <T>(k: string): T | undefined => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}
const write = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v))
const LINK = 'broker-crm-link'
const link = () => read<Link>(LINK)
const setLink = (patch: Partial<Link>) => write(LINK, { ...link(), ...patch })

interface User { sub: string; email: string }
/** Kept in memory only. The long-lived key never reaches this code. */
let access: { value: string; expires: number } | undefined
let current: User | undefined

/** 'none': this copy of the app has no sign-in set up. */
async function askSession(): Promise<User | 'signed_out' | 'none'> {
  const res = await fetch('/api/auth/token', { method: 'POST' })
  if (!res.headers.get('Content-Type')?.includes('json') || res.status === 501) return 'none'
  if (res.status === 401) return 'signed_out'
  if (!res.ok) throw new Error('Could not renew Google access. Try again shortly.')
  const body = (await res.json()) as User & { token: string; expiresIn: number }
  access = { value: body.token, expires: Date.now() + (body.expiresIn - 300) * 1000 }
  return { sub: body.sub, email: body.email }
}

/** Google access lasts about an hour and is renewed silently while the sign-in lasts. */
async function token(): Promise<string> {
  if (access && access.expires > Date.now()) return access.value
  const who = await askSession()
  // Someone may have signed in as another person in a second tab.
  if (typeof who === 'string' || (current && who.sub !== current.sub)) {
    access = undefined
    throw new GoogleError(401, 'Sign in again.')
  }
  return access!.value
}

let changes = 0
let applying = false
let timer: ReturnType<typeof setTimeout> | undefined

function fail(error: unknown) {
  if (!navigator.onLine) return show({ status: 'offline' })
  if (error instanceof GoogleError && error.status === 401) {
    access = undefined
    return show({ status: 'reconnect' })
  }
  if (error instanceof GoogleError && error.status === 403)
    return show({ status: 'error', message: `Google refused access. Sign in again and allow file access. (${error.message})` })
  show({ status: 'error', message: error instanceof Error ? error.message : 'Could not reach Google.' })
}

/** Runs Google tasks one after another, so none is silently skipped. */
let queue: Promise<void> = Promise.resolve()
const run = (task: () => Promise<void>) => (queue = queue.then(task).catch(fail))

/** Makes Drive and this device hold the photos the flats refer to. */
async function syncPhotos(access: string) {
  const wanted = [...new Set(getDb().properties.flatMap((p) => p.photoIds ?? []))]
  const synced = link()?.photos ?? []
  // Only what this device has removed since it last synced. Never simply "not on this device".
  const removed = synced.filter((id) => !wanted.includes(id))
  const local = new Map<string, Blob | undefined>()
  for (const id of wanted) local.set(id, await getPhoto(id))
  if (!removed.length && wanted.every((id) => synced.includes(id) && local.get(id))) return

  show({ status: 'working' })
  const remote = await listPhotos(access)
  const inDrive: string[] = []
  let folder: string | undefined
  for (const id of wanted) {
    const photo = local.get(id)
    const file = remote.get(id)
    if (file) {
      if (!photo) await putPhoto(id, await downloadPhoto(access, file))
    } else if (photo) {
      folder ??= await photoFolder(access)
      await uploadPhoto(access, folder, id, photo)
    } else continue // Still waiting on the phone that took it.
    inDrive.push(id)
  }
  for (const id of removed) {
    const file = remote.get(id)
    if (file) await binPhoto(access, file)
  }
  setLink({ photos: inDrive })
}

/** Records are already safe when this runs, so say that photos are what failed. */
async function photos(access: string) {
  try {
    await syncPhotos(access)
  } catch (error) {
    const why = `Your records are saved, but some photos are not yet. ${error instanceof Error ? error.message : ''}`
    throw error instanceof GoogleError ? new GoogleError(error.status, why) : new Error(why)
  }
}

async function push(overwrite = false) {
  // Opened without internet: the change is kept and sent when the connection returns.
  if (!current) {
    if (!navigator.onLine) show({ status: 'offline' })
    return
  }
  const { owner, sheetId, stamp } = link()!
  // Another person signed in on this phone in a second tab.
  if (owner !== current.sub) return show({ status: 'reconnect' })
  if (!navigator.onLine) return show({ status: 'offline' })
  const access = await token()
  if (!overwrite && (await readStamp(access, sheetId!)) !== stamp) return show({ status: 'choose' })
  show({ status: 'working' })
  const sending = changes
  const next = crypto.randomUUID()
  await writeTabs(access, sheetId!, toTabs(getDb()), next)
  setLink({ stamp: next, dirty: sending !== changes })
  await photos(access)
  const clean = sending === changes
  show({ status: clean ? 'saved' : 'waiting', sheetId })
  if (!clean) schedule()
}

async function pull() {
  const { sheetId } = link()!
  const access = await token()
  show({ status: 'working' })
  const stamp = await readStamp(access, sheetId!)
  const data = fromTabs(await readTabs(access, sheetId!))
  applying = true
  replaceData(data)
  applying = false
  // Loading never removes anything from Drive.
  setLink({ stamp, dirty: false, photos: [] })
  await photos(access)
  show({ status: 'saved', sheetId })
}

function schedule() {
  clearTimeout(timer)
  timer = setTimeout(() => void run(() => push()), 1500)
}

async function clearDevice() {
  applying = true
  wipe()
  applying = false
  await clearPhotos().catch(() => {})
}

/** True only when everything on this device is also in the broker's Drive. */
async function saveEverything(): Promise<boolean> {
  clearTimeout(timer)
  if (link()?.dirty) await push()
  else await photos(await token())
  return !link()?.dirty && state.status !== 'choose'
}

async function connect(user: User) {
  current = user
  const known = link()
  show({ email: user.email, sheetId: known?.sheetId })
  if (known?.owner === user.sub && known.sheetId) {
    setLink({ signedOut: false })
    const stamp = await readStamp(await token(), known.sheetId)
    // An empty stamp means this device has never been in step with the Sheet, so never load over it unasked.
    if (stamp !== known.stamp) return known.dirty || !known.stamp ? show({ status: 'choose' }) : pull()
    if (known.dirty || !known.stamp) return push()
    // Nothing to write, but photos may still be waiting.
    await photos(await token())
    return show({ status: 'saved' })
  }
  // A different person on this device must never receive the previous broker's records.
  if (known && known.owner !== user.sub) await clearDevice()
  applying = true
  markStarted()
  applying = false
  write(LINK, { owner: user.sub, stamp: '', dirty: false } satisfies Link)
  const existing = await findSheet(await token())
  // With nothing on this device there is nothing to choose between.
  const { leads, properties, followUps } = getDb()
  const nothingHere = !leads.length && !properties.length && !followUps.length
  if (!existing) return nothingHere ? newSheet(true) : show({ status: 'first_time', sheetId: undefined })
  setLink({ sheetId: existing })
  if (nothingHere) return pull()
  show({ status: 'choose', sheetId: existing })
}

async function newSheet(copyThisDevice: boolean) {
  show({ status: 'working' })
  const sheetId = await createSheet(await token())
  if (!copyThisDevice) startEmpty()
  setLink({ sheetId, dirty: true })
  await push(true)
}
export const createMySheet = (copyThisDevice: boolean) => run(() => newSheet(copyThisDevice))

export const loadFromSheet = () => run(pull)
export const keepThisDevice = () => run(() => push(true))
/** Finds out who is signed in and brings the Sheet up to date. */
async function begin() {
  const who = await askSession()
  if (who === 'none') return show({ enabled: false, status: 'signed_out' })
  show({ enabled: true })
  if (who !== 'signed_out') return connect(who)
  const known = link()
  // Signed out without asking to be: the month ran out or access was removed.
  show({ status: known?.sheetId && !known.signedOut ? 'reconnect' : 'signed_out', sheetId: known?.sheetId })
}

export const retry = () => run(async () => {
  if (current && link()?.sheetId) return push()
  return begin()
})

export const signIn = () => location.assign('/api/auth/login')

/**
 * Saves to Drive, signs out, then removes the records from this device.
 * disconnect also cancels the app's access at Google, on every device.
 * keep signs out without removing anything, for when saving is not possible.
 */
export const signOut = ({ disconnect = false, keep = false } = {}) =>
  run(async () => {
    const known = link()
    // Records that were never in a Sheet exist only here, so they stay.
    let clear = !keep && !!known?.sheetId && !!known.stamp
    if (clear) {
      let safe = false
      try {
        safe = await saveEverything()
      } catch {
        // Reported below.
      }
      if (!safe) {
        return show({
          status: state.status === 'choose' ? 'choose' : 'error', stuck: true,
          message: 'You are still signed in, because not everything is saved to your Drive yet.',
        })
      }
    }
    const res = await fetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({ disconnect }) })
    if (!res.ok) throw new Error('Could not sign out. Try again when you are online.')
    access = undefined
    current = undefined
    clearTimeout(timer)
    // A change made while signing out has not been saved.
    clear &&= !link()?.dirty
    if (clear) {
      localStorage.removeItem(LINK)
      await clearDevice()
    } else if (link()) setLink({ signedOut: true })
    show({ status: 'signed_out', email: undefined, sheetId: clear ? undefined : link()?.sheetId })
  })

const problems: Record<string, string> = {
  no_access: 'Google did not get permission to save files. Sign in again and tick the file permission.',
  failed: 'Google sign-in did not finish. Please try again.',
}

export function startSync() {
  subscribe(() => {
    if (applying || !link()?.sheetId) return
    changes++
    setLink({ dirty: true })
    if (['signed_out', 'choose', 'reconnect', 'first_time'].includes(state.status)) return
    show({ status: 'waiting' })
    schedule()
  })
  window.addEventListener('online', () => void retry())

  // Keep the status visible if the app is opened without internet.
  if (link()?.sheetId) show({ enabled: true, sheetId: link()!.sheetId })

  const problem = new URLSearchParams(location.search).get('auth')
  void run(begin).then(() => {
    if (problem && state.enabled) show({ message: problems[problem] ?? problems.failed })
  })
}
