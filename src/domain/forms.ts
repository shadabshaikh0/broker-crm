import { AMOUNT, parseListing, rupees, type ParsedListing } from './parseListing'
import type { Furnishing, Transaction } from './types'

// The blank forms a broker sends, and the reading of what comes back.

const customerFields = [
  'Name', 'Mobile', 'Buy or Rent', 'Areas', 'BHK', 'Maximum budget', 'Parking needed (yes/no)', 'Ready to move (yes/no)',
]
const ownerFields = [
  'Society', 'Area', 'Sale or Rent', 'BHK', 'Price or monthly rent', 'Deposit (if rent)', 'Carpet area (sq. ft.)',
  'Floor / total floors', 'Furnishing', 'Parking (yes/no)', 'Ready to move (yes/no)', 'Owner name', 'Owner mobile',
]

const blank = (title: string, fields: string[], signature: string) =>
  [`*${title}*`, 'Please fill this and send it back.', '', ...fields.map((f) => `${f}: `), ...(signature ? ['', signature] : [])].join('\n')

export const customerForm = (signature = '') => blank('Your flat requirement', customerFields, signature)
export const ownerForm = (signature = '') => blank('Your flat details', ownerFields, signature)

/** "Carpet area (sq. ft.)" and "carpet area" are the same label. */
const key = (label: string) => label.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim().toLowerCase()

/** The filled lines of a form, or nothing if the text is not one. */
function readForm(input: string, fields: string[]): Map<string, string> | undefined {
  const known = new Set(fields.map(key))
  const found = new Map<string, string>()
  let labels = 0
  for (const line of input.replace(/[*_~]/g, '').split('\n')) {
    // A label may carry a colon inside its brackets, so split at the first colon outside them.
    const m = line.match(/^\s*((?:\([^)]*\)|[^:(])+):(.*)$/)
    if (!m || !known.has(key(m[1]))) continue
    labels++
    if (m[2].trim()) found.set(key(m[1]), m[2].trim())
  }
  return labels >= 3 ? found : undefined
}

const yesNo = (v = '') => (/^(y|yes|haan?)\b/i.test(v) ? true : /^(n|no|not)\b/i.test(v) ? false : undefined)

const transactionOf = (v = ''): Transaction | undefined =>
  /rent|lease/i.test(v) ? 'rent' : /buy|sale|sell|purchase/i.test(v) ? 'buy' : undefined

/** The largest amount mentioned, so "70 to 80 lakh" is 80 lakh. A bare small sale figure means lakh. */
function amount(v = '', transaction?: Transaction): number | undefined {
  const values = [...v.matchAll(new RegExp(AMOUNT, 'gi'))].map((m) => {
    const n = rupees(m[1], m[2])
    return n >= 1000 ? n : !m[2] && transaction !== 'rent' ? n * 100_000 : m[2] ? n : 0
  })
  return Math.max(0, ...values) || undefined
}

const mentioned = (text: string, areas: string[]) =>
  areas.filter((a) => new RegExp(String.raw`(?<![a-z\d])${a.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z\d])`).test(text.toLowerCase()))

const number = (v = '') => Number(v.replace(/,/g, '').match(/\d+/)?.[0]) || undefined

const mobile = (v = '') => v.replace(/[^\d+]/g, '') || undefined

export interface ParsedRequirement {
  name?: string
  phone?: string
  transaction?: Transaction
  localities: string[]
  bhks: number[]
  maxBudget?: number
  parking?: boolean
  readyToMove?: boolean
  /** Areas asked for that are not in the broker's list. */
  otherAreas?: string
}

/** A customer's reply: the form, or failing that whatever they typed. */
export function parseRequirement(input: string, areas: string[]): ParsedRequirement {
  const form = readForm(input, customerFields)
  if (!form) {
    const listing = parseListing(input, areas)
    const sizes = [...input.matchAll(/(?<![\d.])([1-4])(?=\s*-?\s*bhk\b|\s*(?:or|\/|,|and)\s*[1-4]\s*-?\s*bhk\b)/gi)]
    return {
      phone: listing.ownerPhone,
      transaction: listing.transaction,
      localities: mentioned(input, areas),
      bhks: [...new Set(sizes.map((m) => Number(m[1])))].sort(),
      maxBudget: listing.price,
      parking: listing.parking,
      readyToMove: listing.readyToMove,
    }
  }
  const wanted = form.get('areas') ?? ''
  const localities = mentioned(wanted, areas)
  const rest = wanted.split(/,|\/|&|\bor\b|\band\b/i).map((s) => s.trim())
    .filter((s) => s && !localities.some((a) => s.toLowerCase().includes(a.toLowerCase())))
  let transaction = transactionOf(form.get('buy or rent'))
  const maxBudget = amount(form.get('maximum budget'), transaction)
  if (!transaction && maxBudget) transaction = maxBudget >= 500_000 ? 'buy' : 'rent'
  return {
    name: form.get('name'),
    phone: mobile(form.get('mobile')),
    transaction,
    localities,
    bhks: [...new Set((form.get('bhk') ?? '').match(/[1-4]/g)?.map(Number) ?? [])].sort(),
    maxBudget,
    parking: yesNo(form.get('parking needed')),
    readyToMove: yesNo(form.get('ready to move')),
    otherAreas: rest.join(', ') || undefined,
  }
}

const furnishingOf = (v = ''): Furnishing | undefined =>
  /^no\b|un[\s-]?furnished/i.test(v) ? 'unfurnished' : /semi/i.test(v) ? 'semi' : /furnished|^full|^yes/i.test(v) ? 'furnished' : undefined

/** An owner's reply: the form, or failing that the message as any listing is read. */
export function parseOwnerReply(input: string, areas: string[]): ParsedListing {
  const form = readForm(input, ownerFields)
  if (!form) return parseListing(input, areas)
  let transaction = transactionOf(form.get('sale or rent'))
  const price = amount(form.get('price or monthly rent'), transaction)
  if (!transaction && price) transaction = price >= 500_000 ? 'buy' : 'rent'
  const [floor, totalFloors] = (form.get('floor / total floors') ?? '').match(/\d+/g)?.map(Number) ?? []
  return {
    name: form.get('society'),
    transaction,
    locality: mentioned(form.get('area') ?? '', areas)[0],
    bhk: Number(form.get('bhk')?.match(/[1-4]/)?.[0]) || undefined,
    price,
    deposit: amount(form.get('deposit'), 'rent'),
    carpet: number(form.get('carpet area')),
    floor,
    totalFloors,
    furnishing: furnishingOf(form.get('furnishing')),
    parking: yesNo(form.get('parking')),
    readyToMove: yesNo(form.get('ready to move')),
    ownerName: form.get('owner name'),
    ownerPhone: mobile(form.get('owner mobile')),
  }
}
