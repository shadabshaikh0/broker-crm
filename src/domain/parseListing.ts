import type { Furnishing, Transaction } from './types'

/** What could be read from a pasted listing. Anything absent stays undefined for the broker to fill. */
export interface ParsedListing {
  name?: string
  transaction?: Transaction
  locality?: string
  bhk?: number
  price?: number
  carpet?: number
  parking?: boolean
  readyToMove?: boolean
  furnishing?: Furnishing
  deposit?: number
  floor?: number
  totalFloors?: number
  ownerName?: string
  ownerPhone?: string
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const AMOUNT = String.raw`(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|lac|l|k|thousand)?(?![a-z\d])`

export function rupees(digits: string, unit = ''): number {
  const n = Number(digits.replace(/,/g, ''))
  const u = unit.toLowerCase()
  const factor = u.startsWith('c') ? 1_00_00_000 : u.startsWith('l') ? 1_00_000 : u === 'k' || u === 'thousand' ? 1000 : 1
  return Math.round(n * factor)
}

export function parseListing(input: string, localities: string[]): ParsedListing {
  const out: ParsedListing = {}
  // WhatsApp bold, italic and strike marks
  let text = input.replace(/[*_~]/g, '')
  const take = (re: RegExp) => {
    const m = text.match(re)
    // Remove what was read so it is not mistaken for something else, such as the price.
    if (m) text = text.replace(m[0], ' ')
    return m
  }

  const phone = take(/(?<!\d)(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})(?!\d)/)
  if (phone) out.ownerPhone = phone[1].replace(/\D/g, '')
  const owner = take(/\bowner\s*(?:name)?\s*[:\-]\s*([a-z][a-z. ]{1,40})/i)
  if (owner) out.ownerName = owner[1].trim()

  const labelled = take(/^\s*(?:society|project|building)\s*(?:name)?\s*[:\-]\s*(.+)$/im)
  if (labelled) out.name = labelled[1].trim()

  const bhk = take(/(?<![\d.])([1-4])\s*-?\s*bhk\b/i)
  if (bhk) out.bhk = Number(bhk[1])

  const carpet = take(/(\d{3,4})\s*(?:sq\.?\s*-?\s*(?:ft|feet)\.?|sft)(?:\s*carpet)?/i) ?? take(/carpet\s*(?:area)?\s*[:\-]?\s*(\d{3,4})/i)
  if (carpet) out.carpet = Number(carpet[1])

  const floor = take(/(\d{1,2})(?:st|nd|rd|th)?\s*floor(?:\s*(?:of|\/|out of)\s*(\d{1,2}))?/i)
  if (floor) {
    out.floor = Number(floor[1])
    if (floor[2]) out.totalFloors = Number(floor[2])
  }

  const deposit = take(new RegExp(String.raw`\bdeposit\s*[:\-]?\s*${AMOUNT}`, 'i'))
  if (deposit) out.deposit = rupees(deposit[1], deposit[2])
  take(new RegExp(String.raw`\b(?:maintenance|maint)\.?\s*[:\-]?\s*${AMOUNT}`, 'i'))

  const lower = text.toLowerCase()
  const locality = localities.find((l) => new RegExp(String.raw`(?<![a-z\d])${escape(l.toLowerCase())}(?![a-z\d])`).test(lower))
  if (locality) out.locality = locality

  if (/\b(rent|rental|lease|per month|pm)\b|\/\s*month/.test(lower)) out.transaction = 'rent'
  else if (/\b(sale|sell|selling|resale|buy)\b/.test(lower)) out.transaction = 'buy'

  const labelledPrice = text.match(new RegExp(String.raw`\b(?:price|rent|asking|cost|budget)\b\s*[:\-@]?\s*${AMOUNT}`, 'i'))
  const withUnit = [...text.matchAll(new RegExp(AMOUNT, 'gi'))].find((m) => m[2])
  const plain = text.match(/(?:₹|\brs\.?)\s*(\d[\d,]{3,})/i)
  const found = labelledPrice ?? withUnit ?? plain
  if (found) {
    const value = rupees(found[1], found[2])
    // "Price 82" means lakh; a bare small number for rent is not trusted.
    if (value >= 1000) out.price = value
    else if (!found[2] && out.transaction !== 'rent') out.price = value * 1_00_000
  }
  if (!out.transaction && out.price) out.transaction = out.price >= 5_00_000 ? 'buy' : 'rent'

  if (/\b(no|without)\s+(car\s*)?parking\b|parking\s*[:\-]\s*no\b/.test(lower)) out.parking = false
  else if (/\bparking\b/.test(lower)) out.parking = true

  if (/under[\s-]*construction|not\s+ready|possession\s*(in|by|from)\b/.test(lower)) out.readyToMove = false
  else if (/ready[\s-]*(to[\s-]*move|possession)|\bready\b|immediate\s+possession/.test(lower)) out.readyToMove = true

  if (/\bun[\s-]?furnished\b/.test(lower)) out.furnishing = 'unfurnished'
  else if (/\bsemi[\s-]?furnished\b/.test(lower)) out.furnishing = 'semi'
  else if (/\b(fully[\s-]?)?furnished\b/.test(lower)) out.furnishing = 'furnished'

  if (!out.name && locality) {
    // "... in Green Heights, NIBM" or a line such as "Green Heights, NIBM".
    // No "i" flag: the capital letters are how a society name is told apart from other words.
    const anyCase = [...locality]
      .map((c) => (c.toLowerCase() === c.toUpperCase() ? escape(c) : `[${c.toUpperCase()}${c.toLowerCase()}]`))
      .join('')
    const m = text.match(new RegExp(String.raw`(?:\b(?:[Ii]n|[Aa]t)\s+|^\s*)((?:[A-Z][\w'&]*)(?:[ \t]+[A-Z][\w'&]*){0,3})\s*,\s*${anyCase}(?![a-zA-Z])`, 'm'))
    if (m && !/\b(bhk|flat|sale|rent|available)\b/i.test(m[1])) out.name = m[1].trim()
  }
  return out
}
