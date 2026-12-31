import { describe, expect, it } from 'vitest'
import { createSeed } from '@/data/seed'
import { inDays } from '@/lib/dates'
import { leadStatus, propertyStatus } from './status'

const { leads, properties } = createSeed()
const lead = { ...leads[0], stage: 'contacted' as const, paused: false, archived: false }
const call = (days: number) => [{ id: 'f', leadId: lead.id, type: 'call' as const, due: inDays(days).toISOString(), done: false }]

describe('lead status', () => {
  it('says what to do next', () => {
    expect(leadStatus(lead, call(-1))).toMatchObject({ label: 'Call overdue', tone: 'red', group: 'action' })
    expect(leadStatus(lead, call(3))).toMatchObject({ label: 'Call planned', group: 'planned' })
    expect(leadStatus(lead, [])).toMatchObject({ label: 'Plan a follow-up', group: 'action' })
  })
  it('does not chase paused or finished leads, even with an old call', () => {
    expect(leadStatus({ ...lead, paused: true }, call(-1))).toMatchObject({ label: 'Paused', group: 'off' })
    expect(leadStatus({ ...lead, stage: 'closed' }, call(-1))).toMatchObject({ label: 'Deal done' })
  })
})

describe('property status', () => {
  const flat = { ...properties[0], status: 'available' as const }
  it('separates fresh, unchecked and unavailable flats', () => {
    expect(propertyStatus({ ...flat, verifiedAt: new Date().toISOString() }).label).toBe('Available')
    expect(propertyStatus({ ...flat, verifiedAt: inDays(-20).toISOString() })).toMatchObject({ label: 'Check with owner', group: 'check' })
    expect(propertyStatus({ ...flat, status: 'on_hold' }).group).toBe('hold')
    expect(propertyStatus({ ...flat, status: 'sold' }).group).toBe('off')
  })
})
