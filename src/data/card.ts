import { cardFacts } from '@/domain/whatsapp'
import type { Property } from '@/domain/types'
import { getPhoto } from './photos'

// Each flat gets a cover with its details drawn in, then its other photos in full.
const W = 1080
const FONT = "'Plus Jakarta Sans Variable', system-ui, sans-serif"

type Box = [x: number, y: number, w: number, h: number]
const layouts: Box[][] = [
  [],
  [[32, 32, 1016, 816]],
  [[32, 32, 1016, 400], [32, 448, 1016, 400]],
  [[32, 32, 1016, 520], [32, 568, 500, 280], [548, 568, 500, 280]],
]

/** Fills the box, cropping the edges of the photo rather than stretching it. */
function cover(g: CanvasRenderingContext2D, image: ImageBitmap, [x, y, w, h]: Box) {
  const scale = Math.max(w / image.width, h / image.height)
  const sw = w / scale
  const sh = h / scale
  g.save()
  g.beginPath()
  g.roundRect(x, y, w, h, 24)
  g.clip()
  g.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h)
  g.restore()
}

/** Draws text, smaller if it would not fit. */
function write(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, weight = 400, max = W - 96) {
  g.font = `${weight} ${size}px ${FONT}`
  const width = g.measureText(text).width
  if (width > max) g.font = `${weight} ${Math.floor((size * max) / width)}px ${FONT}`
  g.fillStyle = color
  g.fillText(text, x, y)
}

const MOST_PHOTOS = 10
const ON_COVER = 3

/** The photos on this device, in the broker's order. One that cannot be read is skipped. */
async function photosOf(p: Property): Promise<ImageBitmap[]> {
  const found: ImageBitmap[] = []
  for (const id of p.photoIds ?? []) {
    if (found.length === MOST_PHOTOS) break
    const blob = await getPhoto(id).catch(() => undefined)
    if (blob) await createImageBitmap(blob).then((i) => found.push(i), () => {})
  }
  return found
}

/** The circle saying which flat of several a picture belongs to. */
function badge(g: CanvasRenderingContext2D, number: number, y: number) {
  g.fillStyle = '#0b5d50'
  g.beginPath()
  g.arc(112, y, 52, 0, Math.PI * 2)
  g.fill()
  g.textAlign = 'center'
  write(g, String(number), 112, y + 20, 56, '#ffffff', 700)
  g.textAlign = 'left'
}

async function jpeg(canvas: HTMLCanvasElement, name: string): Promise<File> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture'))), 'image/jpeg', 0.85),
  )
  return new File([blob], `${name}.jpg`, { type: 'image/jpeg' })
}

/** number is the flat's place in a list of several, or 0 when it is sent alone. */
export async function drawPictures(property: Property, number: number, signature: string): Promise<File[]> {
  await Promise.all([400, 700].map((w) => document.fonts.load(`${w} 40px 'Plus Jakarta Sans Variable'`, '₹a')))
  const facts = cardFacts(property)
  const all = await photosOf(property)
  const photos = all.slice(0, ON_COVER)
  const sign = signature.split('\n').filter(Boolean)
  const top = photos.length ? 848 : number ? 150 : 0

  const canvas = document.createElement('canvas')
  canvas.width = W
  const g = canvas.getContext('2d')!

  // Chips wrap, so the height is known only after measuring them.
  g.font = `700 30px ${FONT}`
  let cx = 48
  let row = 0
  const chips = facts.chips.map((label) => {
    const w = g.measureText(label).width + 56
    if (cx + w > W - 48) [cx, row] = [48, row + 1]
    const chip = { label, x: cx, row, w }
    cx += w + 16
    return chip
  })
  const chipsAt = top + 270
  const footer = sign.length ? 48 + sign.length * 46 : 0
  canvas.height = chipsAt + (row + 1) * 78 + 26 + footer

  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, W, canvas.height)
  photos.forEach((image, i) => {
    cover(g, image, layouts[photos.length][i])
    image.close()
  })
  if (number) badge(g, number, photos.length ? 112 : 90)

  write(g, facts.name, 48, top + 84, 66, '#10231f', 700)
  write(g, facts.locality, 48, top + 138, 36, '#52655f')
  write(g, facts.price, 48, top + 236, 80, '#0b5d50', 700, 720)
  g.textAlign = 'right'
  write(g, facts.forWhat, W - 48, top + 236, 36, '#52655f', 700, 220)
  g.textAlign = 'left'
  for (const chip of chips) {
    const y = chipsAt + chip.row * 78
    g.fillStyle = '#e3f0ec'
    g.beginPath()
    g.roundRect(chip.x, y, chip.w, 62, 31)
    g.fill()
    write(g, chip.label, chip.x + 28, y + 42, 30, '#0b5d50', 700)
  }
  if (footer) {
    const y = canvas.height - footer
    g.fillStyle = '#0b5d50'
    g.fillRect(0, y, W, footer)
    sign.forEach((line, i) => write(g, line, 48, y + 60 + i * 46, 34, '#ffffff', i ? 400 : 700))
  }

  const slug = `${number ? `${number}-` : ''}${facts.name.replace(/[^\p{L}\p{N}]+/gu, '-')}`
  const files = [await jpeg(canvas, slug)]
  for (const [i, image] of all.slice(ON_COVER).entries()) {
    const page = document.createElement('canvas')
    page.width = image.width
    page.height = image.height
    const c = page.getContext('2d')!
    c.drawImage(image, 0, 0)
    image.close()
    if (number) badge(c, number, 112)
    files.push(await jpeg(page, `${slug}-${ON_COVER + i + 1}`))
  }
  return files
}
