import { dayDiff, formatDue } from '@/lib/dates'
import type { FollowUp, Lead, Property } from './types'

/** red: late. amber: do something. green: good. blue: planned. grey: not active. */
export type Tone = 'red' | 'amber' | 'green' | 'blue' | 'grey'

export interface Status<G> {
  tone: Tone
  label: string
  detail?: string
  /** Which part of the list it belongs in. */
  group: G
}

export type LeadGroup = 'action' | 'planned' | 'off'
export type PropertyGroup = 'check' | 'available' | 'hold' | 'off'

export const leadGroups: [LeadGroup, string][] = [
  ['action', 'Needs action'], ['planned', 'Follow-up planned'], ['off', 'Paused or finished'],
]
export const propertyGroups: [PropertyGroup, string][] = [
  ['check', 'Check with owner'], ['available', 'Available'], ['hold', 'On hold'], ['off', 'Sold, rented or not active'],
]

export type FollowUpGroup = 'late' | 'today' | 'later'
export const followUpGroups: [FollowUpGroup, string][] = [['late', 'Overdue'], ['today', 'Today'], ['later', 'Coming up']]

export function followUpStatus(f: FollowUp): Status<FollowUpGroup> {
  const what = f.type === 'call' ? 'Call' : 'Site visit'
  const detail = formatDue(f.due)
  if (new Date(f.due) < new Date()) return { tone: 'red', label: `${what} overdue`, detail, group: 'late' }
  if (dayDiff(f.due) === 0) return { tone: 'amber', label: `${what} today`, detail, group: 'today' }
  return { tone: 'blue', label: `${what} planned`, detail, group: 'later' }
}

export function leadStatus(lead: Lead, followUps: FollowUp[]): Status<LeadGroup> {
  const off = (label: string, tone: Tone = 'grey') => ({ tone, label, group: 'off' as const })
  if (lead.archived) return off('Archived')
  if (lead.stage === 'closed') return off('Deal done', 'green')
  if (lead.stage === 'lost') return off('Lost')
  if (lead.paused) return off('Paused')

  const next = followUps.filter((f) => f.leadId === lead.id && !f.done).sort((a, b) => a.due.localeCompare(b.due))[0]
  if (!next) return { tone: 'amber', label: 'Plan a follow-up', detail: 'Nothing planned', group: 'action' }
  const { group, ...status } = followUpStatus(next)
  return { ...status, group: group === 'later' ? 'planned' : 'action' }
}

export const isUnchecked = (p: Property) =>
  p.status === 'available' && (!p.verifiedAt || -dayDiff(p.verifiedAt) > 14)

export function propertyStatus(p: Property): Status<PropertyGroup> {
  if (p.status === 'sold') return { tone: 'grey', label: 'Sold', group: 'off' }
  if (p.status === 'rented') return { tone: 'grey', label: 'Rented', group: 'off' }
  if (p.status === 'inactive') return { tone: 'grey', label: 'Not active', group: 'off' }
  if (p.status === 'on_hold') return { tone: 'amber', label: 'On hold', group: 'hold' }
  if (isUnchecked(p))
    return { tone: 'red', label: 'Check with owner', detail: 'Not checked in 2 weeks', group: 'check' }
  return { tone: 'green', label: 'Available', group: 'available' }
}
