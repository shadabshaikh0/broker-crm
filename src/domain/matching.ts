import { formatInr } from './format'
import type { Lead, Property, Settings, Strictness } from './types'

export type MatchKind = 'exact' | 'near' | 'verify'

export interface Match {
  lead: Lead
  property: Property
  kind: MatchKind
  reasons: string[]
}

export type MatchSettings = Pick<Settings, 'toleranceEnabled' | 'tolerancePercent'>

export const isActiveLead = (l: Lead) =>
  !l.paused && !l.archived && l.stage !== 'closed' && l.stage !== 'lost'

/** Returns null when the property must not be shown for this lead. */
export function matchOne(lead: Lead, property: Property, settings: MatchSettings): Match | null {
  const r = lead.requirement
  if (lead.brokerId !== property.brokerId) return null
  if (!isActiveLead(lead) || property.status !== 'available') return null
  if (property.transaction !== r.transaction || property.propertyType !== r.propertyType) return null
  if (!r.bhks.includes(property.bhk) || !r.localities.includes(property.locality)) return null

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
