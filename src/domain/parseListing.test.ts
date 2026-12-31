import { describe, expect, it } from 'vitest'
import { parseListing } from './parseListing'

const parse = (s: string) => parseListing(s, ['Kondhwa', 'NIBM', 'Undri'])

describe('parseListing', () => {
  it('reads a one-line sale message', () => {
    expect(parse('2bhk NIBM 82L parking ready')).toEqual({
      bhk: 2, locality: 'NIBM', price: 8_200_000, transaction: 'buy', parking: true, readyToMove: true,
    })
  })
  it('reads a formatted message with owner details', () => {
    expect(parse(`*Flat for sale*
2 BHK in Green Heights, NIBM
Carpet 850 sq.ft, 4th floor of 11
Price: ₹82 lakh
Covered parking, ready to move, semi-furnished
Owner: Mr. Kulkarni 98765 43210`)).toEqual({
      name: 'Green Heights', locality: 'NIBM', bhk: 2, price: 8_200_000, transaction: 'buy', carpet: 850,
      floor: 4, totalFloors: 11, parking: true, readyToMove: true, furnishing: 'semi',
      ownerName: 'Mr. Kulkarni', ownerPhone: '9876543210',
    })
  })
  it('keeps deposit and maintenance apart from rent', () => {
    expect(parse('1 BHK on rent Undri, deposit 75k, maintenance 2500, rent 18,000, no parking')).toMatchObject({
      transaction: 'rent', price: 18_000, deposit: 75_000, parking: false,
    })
  })
  it('handles crore and under construction', () => {
    expect(parse('3BHK Kondhwa 1.15 Cr under construction')).toMatchObject({ price: 11_500_000, readyToMove: false })
  })
  it('accepts areas the broker added, punctuation included', () => {
    expect(parseListing('2bhk in Sai Park, Camp (East) 60L', ['Camp (East)'])).toMatchObject({
      locality: 'Camp (East)', name: 'Sai Park', price: 6_000_000,
    })
  })
  it('leaves unknown things empty', () => {
    expect(parse('call me about the flat')).toEqual({})
    expect(parse('2 BHK NIBM 9876543210')).not.toHaveProperty('price')
  })
})
