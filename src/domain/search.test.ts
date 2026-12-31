import { describe, expect, it } from 'vitest'
import { createSeed } from '@/data/seed'
import { findLeads, findProperties, matchesText, noLeadFilter, noPropertyFilter } from './search'

const { leads, properties } = createSeed()
const facts = { hasMatches: () => true, hasFollowUp: () => false }
const flats = (patch: Partial<typeof noPropertyFilter>) =>
  findProperties(properties, { ...noPropertyFilter, ...patch }, () => false)

describe('search', () => {
  it('needs every word, in any order, and reads numbers typed with spaces', () => {
    expect(matchesText('nibm 2 bhk', ['Green Heights', 'NIBM', '2bhk'])).toBe(true)
    expect(matchesText('nibm 3bhk', ['NIBM', '2bhk'])).toBe(false)
    expect(matchesText('90000 00001', ['+919000000001'])).toBe(true)
  })
  it('filters price in lakh for sale and rupees for rent', () => {
    const sale = flats({ transaction: 'buy', max: '85' })
    expect(sale.length).toBeGreaterThan(0)
    expect(sale.every((p) => p.transaction === 'buy' && p.price <= 85_00_000)).toBe(true)
    expect(flats({ transaction: 'rent', min: '1' }).every((p) => p.transaction === 'rent')).toBe(true)
  })
  it('ignores a price until sale or rent is chosen', () => {
    expect(flats({ max: '1' })).toHaveLength(properties.length)
  })
  it('combines filters and sorts by price', () => {
    const found = flats({ bhks: [2], sort: 'low' })
    expect(found.every((p) => p.bhk === 2)).toBe(true)
    expect(found.map((p) => p.price)).toEqual(found.map((p) => p.price).sort((a, b) => a - b))
  })
  it('hides archived leads unless asked, and filters by follow-up', () => {
    const archived = [{ ...leads[0], archived: true }, ...leads.slice(1)]
    expect(findLeads(archived, noLeadFilter, facts)).toHaveLength(leads.length - 1)
    expect(findLeads(archived, { ...noLeadFilter, archived: true }, facts)).toHaveLength(1)
    expect(findLeads(leads, { ...noLeadFilter, only: ['no_followup'] }, { ...facts, hasFollowUp: () => true })).toEqual([])
  })
})
