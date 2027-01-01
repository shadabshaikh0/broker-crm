import { formatInr } from './format'
import type { CommunicationLog, Lead, Property, Settings, Strictness } from './types'

export type MatchKind = 'exact' | 'near' | 'verify'

export interface Match {
  lead: Lead
  property: Property
  kind: MatchKind
  reasons: string[]
}

export type MatchSettings = Pick<Settings, 'toleranceEnabled' | 'tolerancePercent'>

export const PRICE_REASON = 'Price'

export const isActiveLead = (l: Lead) =>
  !l.paused && !l.archived && l.stage !== 'closed' && l.stage !== 'lost'

/** Returns null when the property must not be shown for this lead. */
export function matchOne(lead: Lead, property: Property, settings: MatchSettings): Match | null {
  const r = lead.requirement
  if (lead.brokerId !== property.brokerId) return null
  if (!isActiveLead(lead) || property.status !== 'available') return null
  if (property.transaction !== r.transaction || property.propertyType !== r.propertyType) return null
  if (!r.bhks.includes(property.bhk) || !r.localities.includes(property.locality)) return null
  // A flat they turned down stays away, unless it was the price and the price has come down.
  const said = lead.reactions?.[property.id]
  if (said?.verdict === 'rejected' && !(said.reason === PRICE_REASON && property.price < said.price)) return null

  const good: string[] = []
  const near: string[] = []
  const unknown: string[] = []

  const over = property.price - r.maxBudget
  if (over > 0) {
    // Integer arithmetic keeps the tolerance boundary exact.
    const allowed =
      !r.strictBudget && settings.toleranceEnabled && over * 100 <= r.maxBudget * settings.tolerancePercent
    if (!allowed) return null
    near.push(`${formatInr(over)} over budget`)
  } else if (r.minBudget && property.price < r.minBudget) {
    near.push(`${formatInr(r.minBudget - property.price)} under their minimum budget`)
  } else {
    good.push(over === 0 ? 'at budget' : `${formatInr(-over)} below budget`)
  }

  // false = excluded
  const check = (
    known: boolean,
    met: boolean,
    rule: Strictness | undefined,
    ok: string,
    miss: string,
    ask: string,
  ) => {
    if (!known) unknown.push(ask)
    else if (met) good.push(ok)
    else if ((rule ?? 'mandatory') === 'mandatory') return false
    else near.push(miss)
    return true
  }

  if (
    r.parking &&
    !check(property.parking !== undefined, property.parking === true, r.parkingRule,
      'parking confirmed', 'no parking', 'parking not confirmed')
  ) return null
  if (
    r.readyToMove &&
    !check(property.readyToMove !== undefined, property.readyToMove === true, r.possessionRule,
      'ready to move', 'not ready to move', 'possession not confirmed')
  ) return null
  if (
    r.furnishing &&
    !check(property.furnishing !== undefined, property.furnishing === r.furnishing, r.furnishingRule,
      'furnishing matches', 'different furnishing', 'furnishing not confirmed')
  ) return null
  if (
    r.minCarpet &&
    !check(property.carpet !== undefined, (property.carpet ?? 0) >= r.minCarpet, r.carpetRule,
      'carpet area fits', `carpet ${property.carpet} sq. ft., wants ${r.minCarpet}`, 'carpet area not recorded')
  ) return null

  const kind: MatchKind = unknown.length ? 'verify' : near.length ? 'near' : 'exact'
  const reasons = kind === 'exact' ? good : [...unknown, ...near]
  return { lead, property, kind, reasons }
}

const order: Record<MatchKind, number> = { exact: 0, near: 1, verify: 2 }
const rank = (a: Match, b: Match) => order[a.kind] - order[b.kind]

export function matchesForLead(lead: Lead, properties: Property[], settings: MatchSettings): Match[] {
  return properties
    .map((p) => matchOne(lead, p, settings))
    .filter((m): m is Match => m !== null)
    .sort((a, b) => rank(a, b) || b.property.price - a.property.price)
}

export function matchesForProperty(property: Property, leads: Lead[], settings: MatchSettings): Match[] {
  return leads
    .map((l) => matchOne(l, property, settings))
    .filter((m): m is Match => m !== null)
    .sort(rank)
}

/** Matches whose property or lead changed since the broker last opened the lead. */
export function newMatches(lead: Lead, properties: Property[], settings: MatchSettings): Match[] {
  const seen = lead.matchesSeenAt ?? ''
  return matchesForLead(lead, properties, settings).filter(
    (m) => m.property.updatedAt > seen || lead.updatedAt > seen,
  )
}

const DROP_LASTS = 14 * 86_400_000

/** A price cut that is still news. */
export function recentDrop(p: Property) {
  const d = p.priceDrop
  return d && p.status === 'available' && Date.now() - Date.parse(d.at) < DROP_LASTS ? d : undefined
}

/** The price cut to remember after a flat is saved. */
export function priceDropAfter(old: Property | undefined, next: Pick<Property, 'price' | 'transaction'>, at: string): Property['priceDrop'] {
  // A switch between sale and rent is not a price cut.
  if (!old || old.transaction !== next.transaction || next.price > old.price) return undefined
  return next.price < old.price ? { from: old.price, at } : old.priceDrop
}

/** Customers who matched before or after a price cut and have not been sent the new price. */
export function toTell(property: Property, leads: Lead[], logs: CommunicationLog[], settings: MatchSettings): Match[] {
  const drop = recentDrop(property)
  if (!drop || drop.done) return []
  return matchesForProperty(property, leads, settings).filter(
    (m) =>
      m.kind !== 'verify' &&
      // Someone added after the cut never knew the old price.
      m.lead.createdAt <= drop.at &&
      !logs.some((l) => l.outcome === 'sent' && l.leadId === m.lead.id && l.propertyIds.includes(property.id) && l.at >= drop.at),
  )
}

const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Flats that look like the one being typed in: same society, size and price. */
export function sameFlats(
  flat: Pick<Property, 'name' | 'locality' | 'bhk' | 'price' | 'transaction'> & { id?: string },
  properties: Property[],
) {
  return properties.filter(
    (p) => p.id !== flat.id && plain(flat.name) !== '' && plain(p.name) === plain(flat.name) &&
      p.locality === flat.locality && p.bhk === flat.bhk && p.price === flat.price && p.transaction === flat.transaction,
  )
}
