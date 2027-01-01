import { toCsv } from '@/domain/csv'
import { getPhoto, putPhoto } from './photos'
import type { Db } from './store'

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// en-CA writes YYYY-MM-DD, in local time.
const today = () => new Date().toLocaleDateString('en-CA')
// The byte order mark makes Excel read ₹ and Indian-language names correctly.
const csv = (name: string, body: string) => download(`${name}-${today()}.csv`, `\uFEFF${body}`, 'text/csv')

export function exportLeads(db: Db) {
  csv('leads', toCsv(
    ['ID', 'Name', 'Mobile', 'Buy or rent', 'BHK', 'Localities', 'Maximum budget (Rs)', 'Stage', 'Source', 'Notes'],
    db.leads.map((l) => [l.id, l.name, `(${l.phone.slice(0, -10)}) ${l.phone.slice(-10)}`, l.requirement.transaction,
      l.requirement.bhks.join(' / '), l.requirement.localities.join(' / '), l.requirement.maxBudget, l.stage, l.source, l.notes]),
  ))
}

export function exportProperties(db: Db) {
  csv('properties', toCsv(
    ['ID', 'Name', 'Sale or rent', 'Locality', 'BHK', 'Price (Rs)', 'Carpet sq ft', 'Status', 'Owner', 'Owner phone', 'Brokerage', 'Notes'],
    db.properties.map((p) => [p.id, p.name, p.transaction === 'buy' ? 'sale' : 'rent', p.locality, p.bhk, p.price,
      p.carpet, p.status, p.ownerName, p.ownerPhone, p.brokerage, p.internalNotes]),
  ))
}

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

export async function saveBackup(db: Db) {
  const photos: Record<string, string> = {}
  for (const id of db.properties.flatMap((p) => p.photoIds ?? [])) {
    const blob = await getPhoto(id)
    if (blob) photos[id] = await asDataUrl(blob)
  }
  download(`brokernote-backup-${today()}.json`, JSON.stringify({ db, photos }), 'application/json')
}

/** Returns the data in a backup file, after storing its photos. Throws if the file is not a backup. */
export async function readBackup(file: File): Promise<Db> {
  const { db, photos } = JSON.parse(await file.text())
  const ok =
    db && [db.leads, db.properties, db.followUps, db.logs].every(Array.isArray) && db.settings &&
    db.leads.every((l: Db['leads'][number]) => l.id && l.name && Array.isArray(l.requirement?.localities)) &&
    db.properties.every((p: Db['properties'][number]) => p.id && p.name && typeof p.price === 'number')
  if (!ok) throw new Error('Not a backup file')
  for (const [id, url] of Object.entries<string>(photos ?? {}))
    if (url.startsWith('data:image/')) await putPhoto(id, await (await fetch(url)).blob())
  return db as Db
}
