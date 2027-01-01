import { describe, expect, it } from 'vitest'
import { BROKER_ID, createSeed, rahulRequirement } from '@/data/seed'
import { matchesForLead, matchesForProperty, matchOne } from './matching'
import type { Lead, Property } from './types'
import { cardFacts, draftMessage, normalizePhone, signature, visitMessage, whatsappUrl } from './whatsapp'

const settings = { toleranceEnabled: true, tolerancePercent: 10 }
const { properties } = createSeed()
const [green, royal, palm] = properties
const rahul: Lead = {
  id: 'r', brokerId: BROKER_ID, name: 'Rahul Sharma', phone: '919876543210', stage: 'new',
  paused: false, archived: false, requirement: rahulRequirement, createdAt: '', updatedAt: '',
}
const flat = (over: Partial<Property>): Property => ({ ...green, ...over })
const run = (p: Property, lead = rahul) => matchOne(lead, p, settings)

describe('matching', () => {
  it('is exact up to and including the budget', () => {
    expect(run(flat({ price: 8_500_000 }))?.kind).toBe('exact')
  })
  it('is near with the amount over', () => {
    expect(run(palm)).toMatchObject({ kind: 'near', reasons: ['₹3 lakh over budget'] })
  })
  it('excludes over budget when strict or tolerance is off', () => {
    expect(run(palm, { ...rahul, requirement: { ...rahulRequirement, strictBudget: true } })).toBeNull()
    expect(matchOne(rahul, palm, { ...settings, toleranceEnabled: false })).toBeNull()
  })
  it('holds the 10% boundary', () => {
    expect(run(flat({ price: 9_350_000 }))?.kind).toBe('near')
    expect(run(flat({ price: 9_350_001 }))).toBeNull()
  })
  it('asks to verify unknown parking', () => {
    expect(run(flat({ parking: undefined }))?.kind).toBe('verify')
  })
  it('excludes sold, wrong locality and another broker', () => {
    expect(run(flat({ status: 'sold' }))).toBeNull()
    expect(run(flat({ locality: 'Baner' }))).toBeNull()
    expect(run(flat({ brokerId: 'someone-else' }))).toBeNull()
  })
  it('excludes a missed mandatory need but keeps a flexible one as near', () => {
    expect(run(flat({ parking: false }))).toBeNull()
    const flexible = { ...rahul, requirement: { ...rahulRequirement, parkingRule: 'flexible' as const } }
    expect(run(flat({ parking: false }), flexible)).toMatchObject({ kind: 'near', reasons: ['no parking'] })
  })
  it('skips paused, closed and lost leads', () => {
    expect(run(green, { ...rahul, paused: true })).toBeNull()
    expect(run(green, { ...rahul, stage: 'closed' })).toBeNull()
    expect(run(green, { ...rahul, stage: 'lost' })).toBeNull()
  })
  it('ranks exact first and works in both directions', () => {
    const found = matchesForLead(rahul, [palm, royal, green], settings)
    expect(found.map((m) => m.property.name)).toEqual(['Green Heights', 'Royal Residency', 'Palm Avenue'])
    expect(matchesForProperty(green, [rahul], settings)).toHaveLength(1)
  })
})

describe('whatsapp', () => {
  it('normalises Indian and international numbers', () => {
    for (const n of ['9876543210', '098765 43210', '+91 98765-43210', '919876543210', '00919876543210'])
      expect(normalizePhone(n)).toBe('919876543210')
    expect(normalizePhone('+971 50 123 4567')).toBe('971501234567')
    for (const n of ['12345', '1234567890', 'abc9876543210', '+91 12345']) expect(normalizePhone(n)).toBeNull()
  })
  it('never leaks private fields', () => {
    const secret = flat({
      ownerName: 'OWNERNAME', ownerPhone: '9999999999', brokerage: 'BROKERAGE', internalNotes: 'INTERNAL',
    })
    const text = draftMessage('Rahul Sharma', [secret, royal])
    for (const s of ['OWNERNAME', '9999999999', 'BROKERAGE', 'INTERNAL']) expect(text).not.toContain(s)
    expect(text).toContain('Hi Rahul')
    expect(text).toContain('two ready-to-move flats with parking')
    expect(text).toContain('2 BHK · 850 sq. ft. carpet · ₹82 lakh')
  })
  it('keeps private fields out of a visit confirmation', () => {
    const text = visitMessage('Rahul Sharma', flat({ ownerName: 'OWNERNAME', internalNotes: 'INTERNAL' }), '2027-01-02T05:30:00Z')
    expect(text).toContain('Green Heights, NIBM')
    expect(text).toContain('2 January')
    expect(text).not.toMatch(/OWNERNAME|INTERNAL/)
  })
  it('signs only when the broker has entered details', () => {
    const none = { brokerName: ' ', businessName: '', brokerPhone: '' }
    expect(signature(none)).toBe('')
    const sign = signature({ brokerName: 'Asha', businessName: 'Asha Homes', brokerPhone: '90000 00000' })
    expect(draftMessage('Rahul', [green], sign).endsWith('Asha, Asha Homes\n90000 00000')).toBe(true)
  })
  it('builds an encoded link', () => {
    expect(whatsappUrl('9876543210', 'a & b')).toBe('https://wa.me/919876543210?text=a%20%26%20b')
  })
})

describe('flat pictures', () => {
  it('carry no private owner details, and are numbered in the message', () => {
    const [a, b] = createSeed().properties
    const secret = { ...a, ownerName: 'Secret Owner', ownerPhone: '9999999999', brokerage: 'secret fee', internalNotes: 'secret note' }
    expect(JSON.stringify(cardFacts(secret))).not.toMatch(/secret|9999999999/i)
    expect(draftMessage('Rahul', [a, b])).toContain(`*2. ${b.name}`)
    expect(draftMessage('Rahul', [a])).not.toContain('1. ')
  })
})

describe('details on a flat picture', () => {
  it('shows furnishing and floor, and a deposit only for rent', () => {
    const p = { ...createSeed().properties[0], furnishing: 'semi' as const, floor: 3, totalFloors: 7, deposit: 100_000 }
    expect(cardFacts({ ...p, transaction: 'rent' }).chips).toEqual(expect.arrayContaining(['Semi-furnished', 'Floor 3 of 7', 'Deposit ₹1 lakh']))
    expect(cardFacts({ ...p, transaction: 'buy' }).chips.join()).not.toContain('Deposit')
  })
})
