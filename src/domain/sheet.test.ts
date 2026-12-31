import { describe, expect, it } from 'vitest'
import { createSeed } from '@/data/seed'
import { fromTabs, toTabs, type Data } from './sheet'

const data: Data = {
  ...createSeed(),
  logs: [],
  settings: {
    brokerName: 'A', businessName: '', brokerPhone: '', localities: ['NIBM'],
    toleranceEnabled: true, tolerancePercent: 10,
  },
}

describe('sheet layout', () => {
  it('reads back exactly what it wrote, even with blank rows added', () => {
    const tabs = toTabs(data)
    tabs.Leads.push(['', ''])
    expect(fromTabs(tabs)).toEqual(JSON.parse(JSON.stringify(data)))
  })
  it('refuses a damaged sheet instead of losing rows', () => {
    const tabs = toTabs(data)
    tabs.Flats[1][tabs.Flats[1].length - 1] = 'oops'
    expect(() => fromTabs(tabs)).toThrow('Row 2')
    expect(() => fromTabs({ ...toTabs(data), Leads: [] })).toThrow('Leads')
  })
})
