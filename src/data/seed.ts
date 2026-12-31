import type { FollowUp, Lead, Property, Requirement } from '@/domain/types'

export const BROKER_ID = 'demo-broker'
export const LOCALITIES = ['Kondhwa', 'NIBM', 'Undri']

/** Fictional. The walkthrough asks the broker to add this lead by hand. */
export const rahulRequirement: Requirement = {
  transaction: 'buy', propertyType: 'apartment', localities: ['NIBM', 'Kondhwa', 'Undri'], bhks: [2],
  minBudget: 7_000_000, maxBudget: 8_500_000, parking: true, readyToMove: true,
}

export function createSeed(now = new Date()) {
  const at = (days: number, hour = 11) => {
    const d = new Date(now)
    d.setDate(d.getDate() + days)
    d.setHours(hour, 0, 0, 0)
    return d.toISOString()
  }
  const property = (p: Partial<Property> & Pick<Property, 'id' | 'name' | 'locality' | 'price'>): Property => ({
    brokerId: BROKER_ID, transaction: 'buy', propertyType: 'apartment', city: 'Pune', bhk: 2,
    status: 'available', parking: true, readyToMove: true, verifiedAt: at(-3),
    createdAt: at(-20), updatedAt: at(-20), ...p,
  })
  const lead = (
    l: Pick<Lead, 'id' | 'name' | 'phone' | 'stage'> & { requirement: Partial<Requirement> },
  ): Lead => ({
    brokerId: BROKER_ID, paused: false, archived: false,
    lastContactAt: at(-4), matchesSeenAt: at(-2), createdAt: at(-15), updatedAt: at(-15), ...l,
    requirement: {
      transaction: 'buy', propertyType: 'apartment', localities: ['NIBM'], bhks: [2],
      maxBudget: 8_500_000, ...l.requirement,
    },
  })

  const properties: Property[] = [
    property({ id: 'p1', name: 'Green Heights', locality: 'NIBM', price: 8_200_000, carpet: 850,
      ownerName: 'S. Kulkarni (fictional)', brokerage: '1%', internalNotes: 'Owner will take 80' }),
    property({ id: 'p2', name: 'Royal Residency', locality: 'Undri', price: 7_500_000, carpet: 790 }),
    property({ id: 'p3', name: 'Palm Avenue', locality: 'Kondhwa', price: 8_800_000, carpet: 910 }),
    property({ id: 'p4', name: 'Lakeview Towers', locality: 'Undri', price: 7_800_000, carpet: 800,
      parking: undefined, verifiedAt: at(-30) }),
    property({ id: 'p5', name: 'Sunshine Court', locality: 'Kondhwa', price: 24_000, transaction: 'rent',
      furnishing: 'semi', deposit: 75_000 }),
    property({ id: 'p6', name: 'Orchid Enclave', locality: 'NIBM', price: 11_500_000, bhk: 3, carpet: 1150 }),
  ]
  const leads: Lead[] = [
    lead({ id: 'l1', name: 'Sneha Patil', phone: '919000000001', stage: 'interested',
      requirement: { transaction: 'rent', localities: ['Kondhwa', 'NIBM'], maxBudget: 25_000 } }),
    lead({ id: 'l2', name: 'Imran Shaikh', phone: '919000000002', stage: 'contacted',
      requirement: { bhks: [3], maxBudget: 12_000_000 } }),
    lead({ id: 'l3', name: 'Priya Nair', phone: '919000000003', stage: 'visit',
      requirement: { localities: ['Undri', 'Kondhwa'], maxBudget: 8_000_000 } }),
  ]
  const followUps: FollowUp[] = [
    { id: 'f1', leadId: 'l1', type: 'call', due: at(-1), note: 'Confirm move-in date', done: false },
    { id: 'f2', leadId: 'l3', type: 'visit', due: at(0, 18), note: 'Lakeview Towers', done: false },
    { id: 'f3', leadId: 'l2', type: 'call', due: at(2), done: false },
  ]
  return { leads, properties, followUps }
}
