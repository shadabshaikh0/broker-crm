import { useSyncExternalStore } from 'react'
import { priceDropAfter } from '@/domain/matching'
import { clearDrafts } from '@/lib/draft'
import type { CommunicationLog, FollowUp, Lead, Property, Settings } from '@/domain/types'
import { BROKER_ID, createSeed, LOCALITIES } from './seed'

export interface Db {
  leads: Lead[]
  properties: Property[]
  followUps: FollowUp[]
  logs: CommunicationLog[]
  settings: Settings
}

const KEY = 'broker-crm-demo-v1'
const defaultSettings = (): Settings => ({
  brokerName: '', businessName: '', brokerPhone: '', localities: [...LOCALITIES],
  toleranceEnabled: true, tolerancePercent: 10,
})

/** Fills settings added after the data was saved. */
function complete(saved: Db): Db {
  const settings = { ...defaultSettings(), ...saved.settings }
  if (settings.brokerName === 'Demo Broker') settings.brokerName = ''
  return { ...saved, settings }
}

const empty = (): Db => ({ leads: [], properties: [], followUps: [], logs: [], settings: defaultSettings() })
/** Sample records, only when the broker asks for them. */
const fresh = (): Db => ({
  ...createSeed(),
  logs: [],
  settings: defaultSettings(),
})

function load(): Db {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) {
      started = true
      return complete(JSON.parse(saved) as Db)
    }
  } catch {
    // Unreadable or blocked storage: start empty.
  }
  return empty()
}

/** False until this device holds the broker's own choice of records, even an empty one. */
let started = false
let db = load()
const listeners = new Set<() => void>()

function set(next: Db) {
  db = next
  started = true
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    // Keep working in memory.
  }
  listeners.forEach((l) => l())
}

export const getDb = () => db
/** Keeps the records as they are, and stops showing the welcome screen. */
export const markStarted = () => {
  if (!started) set(db)
}
export const useStarted = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => started)
export const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))

export const useDb = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => db,
  )

const now = () => new Date().toISOString()
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [item, ...list]
}

export type LeadInput = Omit<Lead, 'id' | 'brokerId' | 'createdAt' | 'updatedAt'> & { id?: string }
export type PropertyInput = Omit<Property, 'id' | 'brokerId' | 'createdAt' | 'updatedAt'> & { id?: string }

export function saveLead(input: LeadInput): string {
  const old = db.leads.find((l) => l.id === input.id)
  const lead: Lead = {
    ...input,
    id: old?.id ?? newId(),
    brokerId: BROKER_ID,
    createdAt: old?.createdAt ?? now(),
    updatedAt: now(),
  }
  set({ ...db, leads: upsert(db.leads, lead) })
  return lead.id
}

export function saveProperty(input: PropertyInput): string {
  const old = db.properties.find((p) => p.id === input.id)
  const property: Property = {
    ...input,
    id: old?.id ?? newId(),
    brokerId: BROKER_ID,
    createdAt: old?.createdAt ?? now(),
    updatedAt: now(),
    priceDrop: priceDropAfter(old, input, now()),
  }
  set({ ...db, properties: upsert(db.properties, property) })
  return property.id
}

/** Changes that must not count as an edit for "new matches". */
export function touchLead(id: string, patch: Partial<Lead>) {
  set({ ...db, leads: db.leads.map((l) => (l.id === id ? { ...l, ...patch } : l)) })
}

export function touchProperty(id: string, patch: Partial<Property>) {
  set({ ...db, properties: db.properties.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
}

export function saveFollowUp(f: FollowUp) {
  set({ ...db, followUps: upsert(db.followUps, f) })
}

export function logShare(leadId: string, propertyIds: string[]): string {
  const log: CommunicationLog = { id: newId(), leadId, propertyIds, at: now(), outcome: 'opened' }
  set({ ...db, logs: [log, ...db.logs] })
  return log.id
}

export function confirmShare(logId: string, sent: boolean) {
  const log = db.logs.find((l) => l.id === logId)
  if (!log) return
  set({
    ...db,
    logs: db.logs.map((l) => (l.id === logId ? { ...l, outcome: sent ? 'sent' : 'not_sent' } : l)),
    leads: db.leads.map((l) => (sent && l.id === log.leadId ? { ...l, lastContactAt: now() } : l)),
  })
}

export const saveSettings = (settings: Settings) => set({ ...db, settings })
export const resetDemo = () => set({ ...fresh(), settings: db.settings })
export const startEmpty = () => {
  clearDrafts()
  set({ ...db, leads: [], properties: [], followUps: [], logs: [] })
}
/** Removes everything, including the broker's own details. */
export const wipe = () => {
  clearDrafts()
  db = empty()
  started = false
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing was stored.
  }
  listeners.forEach((l) => l())
}
export const replaceData = (next: Db) => set(complete(next))
