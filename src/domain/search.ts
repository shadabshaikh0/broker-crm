import type { Furnishing, Lead, Property, PropertyStatus, Stage, Transaction } from './types'

/** Every typed word must appear somewhere. Numbers also match inside phone numbers typed with spaces. */
export function matchesText(query: string, parts: (string | undefined)[]): boolean {
  const text = parts.filter(Boolean).join(' ').toLowerCase()
  const q = query.trim().toLowerCase()
  if (/^\+?[\d\s-]{4,}$/.test(q)) return text.replace(/(\d)[\s-]+(?=\d)/g, '$1').includes(q.replace(/[^\d]/g, ''))
  // "2bhk" and "2 bhk" are the same thing.
  return q.replace(/(\d)\s*bhk/g, '$1bhk').split(/\s+/).every((word) => text.includes(word))
}

export type Sort = 'newest' | 'low' | 'high' | 'name'

/** Money is typed in lakh for sale and in rupees for rent. */
export const toRupees = (value: string, transaction: Transaction | '') =>
  value.trim() === '' || !transaction || !(Number(value) >= 0)
    ? undefined
    : Math.round(Number(value) * (transaction === 'buy' ? 100_000 : 1))

const inRange = (n: number, min?: number, max?: number) =>
  (min === undefined || n >= min) && (max === undefined || n <= max)
const anyOf = <T>(chosen: T[], ...values: T[]) => !chosen.length || values.some((v) => chosen.includes(v))

interface Common {
  query: string
  transaction: Transaction | ''
  bhks: number[]
  areas: string[]
  min: string
  max: string
  sort: Sort
}

export interface LeadFilter extends Common {
  stages: Stage[]
  only: ('matches' | 'no_followup' | 'paused')[]
  archived: boolean
}

export interface PropertyFilter extends Common {
  statuses: PropertyStatus[]
  furnishing: Furnishing[]
  only: ('parking' | 'ready' | 'photos' | 'unchecked')[]
}

const common: Common = { query: '', transaction: '', bhks: [], areas: [], min: '', max: '', sort: 'newest' }
export const noLeadFilter: LeadFilter = { ...common, stages: [], only: [], archived: false }
export const noPropertyFilter: PropertyFilter = { ...common, statuses: [], furnishing: [], only: [] }

function sorted<T extends { name: string; createdAt: string }>(list: T[], sort: Sort, price: (x: T) => number): T[] {
  return [...list].sort((a, b) =>
    sort === 'name' ? a.name.localeCompare(b.name)
      : sort === 'low' ? price(a) - price(b)
        : sort === 'high' ? price(b) - price(a)
          : b.createdAt.localeCompare(a.createdAt),
  )
}

export function findLeads(
  leads: Lead[],
  f: LeadFilter,
  facts: { hasMatches: (l: Lead) => boolean; hasFollowUp: (l: Lead) => boolean },
): Lead[] {
  const min = toRupees(f.min, f.transaction)
  const max = toRupees(f.max, f.transaction)
  const found = leads.filter((l) => {
    const r = l.requirement
    return (
      l.archived === f.archived &&
      matchesText(f.query, [l.name, l.phone, r.localities.join(' '), r.bhks.map((b) => `${b}bhk`).join(' '), l.source, l.notes]) &&
      (!f.transaction || r.transaction === f.transaction) &&
      anyOf(f.bhks, ...r.bhks) &&
      anyOf(f.areas, ...r.localities) &&
      inRange(r.maxBudget, min, max) &&
      anyOf(f.stages, l.stage) &&
      (!f.only.includes('matches') || facts.hasMatches(l)) &&
      (!f.only.includes('no_followup') || !facts.hasFollowUp(l)) &&
      (!f.only.includes('paused') || l.paused)
    )
  })
  return sorted(found, f.sort, (l) => l.requirement.maxBudget)
}

export function findProperties(
  properties: Property[],
  f: PropertyFilter,
  isUnchecked: (p: Property) => boolean,
): Property[] {
  const min = toRupees(f.min, f.transaction)
  const max = toRupees(f.max, f.transaction)
  const found = properties.filter(
    (p) =>
      matchesText(f.query, [p.name, p.locality, p.landmark, `${p.bhk}bhk`, p.ownerName, p.ownerPhone, p.internalNotes]) &&
      (!f.transaction || p.transaction === f.transaction) &&
      anyOf(f.bhks, p.bhk) &&
      anyOf(f.areas, p.locality) &&
      inRange(p.price, min, max) &&
      anyOf(f.statuses, p.status) &&
      (!f.furnishing.length || (!!p.furnishing && f.furnishing.includes(p.furnishing))) &&
      (!f.only.includes('parking') || !!p.parking) &&
      (!f.only.includes('ready') || !!p.readyToMove) &&
      (!f.only.includes('photos') || !!p.photoIds?.length) &&
      (!f.only.includes('unchecked') || isUnchecked(p)),
  )
  return sorted(found, f.sort, (p) => p.price)
}
