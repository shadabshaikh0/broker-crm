import { describe, expect, it } from 'vitest'
import { customerForm, ownerForm, parseOwnerReply, parseRequirement } from './forms'

const areas = ['Kondhwa', 'NIBM', 'Undri']
const sign = 'Test Broker\n90000 00000'
const fill = (form: string, answers: Record<string, string>) =>
  form.split('\n').map((line) => {
    const label = Object.keys(answers).find((a) => line.startsWith(`${a}`) && line.endsWith(': '))
    return label ? line + answers[label] : line
  }).join('\n')

describe('customer form', () => {
  it('reads a filled form and ignores the broker signature', () => {
    const reply = fill(customerForm(sign), {
      Name: 'Rahul Sharma', Mobile: '98765 43210', 'Buy or Rent': 'Buy', Areas: 'nibm, Undri, Wanowrie',
      BHK: '2 or 3', 'Maximum budget': '80-90 lakh', 'Parking needed': 'Yes', 'Ready to move': 'no',
    })
    expect(parseRequirement(reply, areas)).toEqual({
      name: 'Rahul Sharma', phone: '9876543210', transaction: 'buy', localities: ['NIBM', 'Undri'], bhks: [2, 3],
      maxBudget: 9_000_000, parking: true, readyToMove: false, otherAreas: 'Wanowrie',
    })
  })
  it('leaves blank lines blank', () => {
    const r = parseRequirement(customerForm(sign), areas)
    expect(r).toMatchObject({ localities: [], bhks: [] })
    expect([r.name, r.phone, r.maxBudget]).toEqual([undefined, undefined, undefined])
  })
  it('reads rent written short', () => {
    expect(parseRequirement('Name: A\nBuy or Rent: rent\nMaximum budget: 25k', areas)).toMatchObject({ transaction: 'rent', maxBudget: 25_000 })
  })
  it('still reads a free-text reply', () => {
    expect(parseRequirement('Need 2 or 3 BHK in NIBM or Undri, budget 82L', areas)).toMatchObject({
      localities: ['NIBM', 'Undri'], bhks: [2, 3], maxBudget: 8_200_000, transaction: 'buy',
    })
  })
})

describe('owner form', () => {
  it('reads a filled form', () => {
    const reply = fill(ownerForm(sign), {
      Society: 'Green Heights', Area: 'NIBM', 'Sale or Rent': 'Rent', BHK: '2', 'Price or monthly rent': '25,000',
      Deposit: '1 lakh', 'Carpet area': '850', 'Floor / total floors': '3/7', Furnishing: 'Semi furnished',
      'Parking': 'yes', 'Ready to move': 'yes', 'Owner name': 'Mr Kulkarni', 'Owner mobile': '+91 98765 43210',
    })
    expect(parseOwnerReply(reply, areas)).toEqual({
      name: 'Green Heights', locality: 'NIBM', transaction: 'rent', bhk: 2, price: 25_000, deposit: 100_000, carpet: 850,
      floor: 3, totalFloors: 7, furnishing: 'semi', parking: true, readyToMove: true, ownerName: 'Mr Kulkarni', ownerPhone: '+919876543210',
    })
  })
  it('takes a bare sale price as lakh, and reads other messages as before', () => {
    expect(parseOwnerReply('Society: A\nSale or Rent: sale\nPrice or monthly rent: 82', areas).price).toBe(8_200_000)
    expect(parseOwnerReply('2bhk NIBM 82L', areas)).toMatchObject({ bhk: 2, price: 8_200_000 })
  })
})
