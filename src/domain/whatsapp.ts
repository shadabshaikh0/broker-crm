import { formatInr, formatPrice } from './format'
import { recentDrop } from './matching'
import type { Property, Settings } from './types'

/** Digits with country code, or null. A bare 10-digit number is treated as Indian. */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim()
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return null
  let digits = trimmed.replace(/\D/g, '')
  const international = trimmed.startsWith('+') || digits.startsWith('00')
  digits = digits.replace(/^00/, '')
  if (!international) {
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
    if (digits.length === 10) return /^[6-9]/.test(digits) ? `91${digits}` : null
    if (!(digits.length === 12 && digits.startsWith('91'))) return null
  }
  if (digits.startsWith('91') && !/^91[6-9]\d{9}$/.test(digits)) return null
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null
}

/** The link in what was pasted. Maps often copies the place name along with it. */
export const mapUrl = (text: string | undefined) => text?.match(/https?:\/\/\S+/)?.[0]

/** Allow-list of the only property fields a customer may see. */
function publicFields(p: Property) {
  const { name, locality, bhk, carpet, price, transaction, parking, readyToMove, furnishing, floor, totalFloors, deposit } = p
  const map = mapUrl(p.mapLink)
  const was = recentDrop(p)?.from
  return { name, locality, bhk, carpet, price, transaction, parking, readyToMove, furnishing, floor, totalFloors, deposit, map, was }
}

const furnishingLabel = { furnished: 'Furnished', semi: 'Semi-furnished', unfurnished: 'Unfurnished' }

/** What is drawn on a flat's picture. Built from the same allow-list as the message. */
export function cardFacts(property: Property) {
  const p = publicFields(property)
  return {
    name: p.name,
    locality: p.locality,
    price: formatPrice(p),
    forWhat: p.transaction === 'buy' ? 'For sale' : 'For rent',
    chips: [
      `${p.bhk} BHK`,
      p.carpet ? `${p.carpet} sq. ft.` : '',
      p.furnishing ? furnishingLabel[p.furnishing] : '',
      p.floor ? `Floor ${p.floor}${p.totalFloors ? ` of ${p.totalFloors}` : ''}` : '',
      p.parking ? 'Parking' : '',
      p.readyToMove ? 'Ready to move' : '',
      p.transaction === 'rent' && p.deposit ? `Deposit ${formatInr(p.deposit)}` : '',
    ].filter(Boolean),
  }
}

/** The broker's sign-off, or '' until they have entered their details. */
export function signature(s: Pick<Settings, 'brokerName' | 'businessName' | 'brokerPhone'>): string {
  return [[s.brokerName, s.businessName].map((x) => x.trim()).filter(Boolean).join(', '), s.brokerPhone.trim()]
    .filter(Boolean)
    .join('\n')
}

const words = ['zero', 'one', 'two', 'three', 'four', 'five']

export function draftMessage(leadName: string, properties: Property[], sign = ''): string {
  const list = properties.map(publicFields)
  const count = list.length
  const ready = list.every((p) => p.readyToMove) ? 'ready-to-move ' : ''
  const parking = list.every((p) => p.parking) ? ' with parking' : ''
  // Several flats are numbered to match their pictures.
  const blocks = list.map((p, i) =>
    [
      `*${count > 1 ? `${i + 1}. ` : ''}${p.name}, ${p.locality}*`,
      [`${p.bhk} BHK`, p.carpet ? `${p.carpet} sq. ft. carpet` : null, formatPrice(p)]
        .filter(Boolean)
        .join(' · '),
      p.was ? `Price reduced, was ${formatPrice({ ...p, price: p.was })}` : null,
      p.map ? `Location: ${p.map}` : null,
    ].filter(Boolean).join('\n'),
  )
  return [
    `Hi ${leadName.trim().split(/\s+/)[0]} 👋`,
    `I shortlisted ${words[count] ?? count} ${ready}${count === 1 ? 'flat' : 'flats'}${parking} for you.`,
    ...blocks,
    count === 1 ? 'Would you like to visit it this weekend?' : 'Which one would you like to visit this weekend?',
    ...(sign ? [sign] : []),
  ].join('\n\n')
}

const visitTime = (due: string) => {
  const d = new Date(due)
  const day = d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
  return `${day} at ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
}

/** Says when, never who: the customer's name and number stay with the broker. */
export function ownerVisitMessage(property: Property, due: string, sign = ''): string {
  return [
    `Hello ${property.ownerName?.trim() ?? ''}`.trim() + ' 👋',
    `I am bringing a customer to see your flat at *${property.name}, ${property.locality}* on ${visitTime(due)}.`,
    'Please confirm the time works and the flat can be opened.',
    ...(sign ? [sign] : []),
  ].join('\n\n')
}

export function visitMessage(leadName: string, property: Property, due: string, sign = ''): string {
  const p = publicFields(property)
  return [
    `Hi ${leadName.trim().split(/\s+/)[0]} 👋`,
    `Your visit to *${p.name}, ${p.locality}* is booked for ${visitTime(due)}.`,
    [`${p.bhk} BHK · ${formatPrice(p)}`, p.map ? `Location: ${p.map}` : ''].filter(Boolean).join('\n'),
    'Please reply to confirm. See you there!',
    ...(sign ? [sign] : []),
  ].join('\n\n')
}

/** For broker groups: nothing that says which building or whose flat it is. */
export function brokerMessage(property: Property, sign = ''): string {
  const p = publicFields(property)
  const details = [
    p.furnishing ? furnishingLabel[p.furnishing] : '',
    p.parking ? 'Parking' : '',
    p.readyToMove ? 'Ready to move' : '',
    p.transaction === 'rent' && p.deposit ? `Deposit ${formatInr(p.deposit)}` : '',
  ].filter(Boolean).join(' · ')
  return [
    `*${p.bhk} BHK for ${p.transaction === 'buy' ? 'sale' : 'rent'} in ${p.locality}*`,
    [[p.carpet ? `${p.carpet} sq. ft. carpet` : '', formatPrice(p)].filter(Boolean).join(' · '), details].filter(Boolean).join('\n'),
    'Message me if you have a client.',
    ...(sign ? [sign] : []),
  ].join('\n\n')
}

/** Without a number, WhatsApp asks which chat or group to send to. */
export function whatsappUrl(phone: string | undefined, message: string): string {
  const digits = phone === undefined ? '' : normalizePhone(phone)
  if (digits === null) throw new Error('Enter a valid number with country code.')
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}
