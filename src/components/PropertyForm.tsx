import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { compressPhoto, deletePhoto, putPhoto } from '@/data/photos'
import { newId, saveProperty, useDb } from '@/data/store'
import { formatInr } from '@/domain/format'
import { ownerForm, parseOwnerReply } from '@/domain/forms'
import type { Furnishing, Property, PropertyStatus, Transaction } from '@/domain/types'
import { mapUrl, normalizePhone, signature } from '@/domain/whatsapp'
import { Chips, Field } from './common'
import { PasteForm } from './PasteForm'
import { Photo } from './Photo'

export const statusLabel: Record<PropertyStatus, string> = {
  available: 'Available', on_hold: 'On hold', sold: 'Sold', rented: 'Rented', inactive: 'Inactive',
}

const yesNo = (v: boolean | undefined) => (v === undefined ? '' : v ? 'yes' : 'no')
const fromYesNo = (v: string) => (v === '' ? undefined : v === 'yes')
const num = (v: string) => (Number(v) > 0 ? Number(v) : undefined)

function YesNo({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <NativeSelect value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Not confirmed</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </NativeSelect>
    </Field>
  )
}

function Thumb({ onRemove, children }: { onRemove: () => void; children: ReactNode }) {
  return (
    <span className="relative">
      {children}
      <button type="button" aria-label="Remove photo" onClick={onRemove}
        className="press absolute -top-1.5 -right-1.5 flex size-7 items-center justify-center rounded-full bg-foreground text-background">
        <X className="size-4" aria-hidden />
      </button>
    </span>
  )
}

export function PropertyForm({ property: p, onSaved }: { property?: Property; onSaved: (id: string) => void }) {
  const { settings, properties } = useDb()
  const areas = settings.localities
  const [name, setName] = useState(p?.name ?? '')
  const [transaction, setTransaction] = useState<Transaction>(p?.transaction ?? 'buy')
  const [locality, setLocality] = useState(p?.locality ?? '')
  const [bhk, setBhk] = useState<number[]>(p ? [p.bhk] : [])
  const [price, setPrice] = useState(p ? String(p.transaction === 'buy' ? p.price / 100_000 : p.price) : '')
  const [status, setStatus] = useState<PropertyStatus>(p?.status ?? 'available')
  const [parking, setParking] = useState(yesNo(p?.parking))
  const [ready, setReady] = useState(yesNo(p?.readyToMove))
  const [furnishing, setFurnishing] = useState<Furnishing | ''>(p?.furnishing ?? '')
  const [carpet, setCarpet] = useState(String(p?.carpet ?? ''))
  const [floor, setFloor] = useState(String(p?.floor ?? ''))
  const [totalFloors, setTotalFloors] = useState(String(p?.totalFloors ?? ''))
  const [landmark, setLandmark] = useState(p?.landmark ?? '')
  const [mapLink, setMapLink] = useState(p?.mapLink ?? '')
  const [ownerName, setOwnerName] = useState(p?.ownerName ?? '')
  const [ownerPhone, setOwnerPhone] = useState(p?.ownerPhone ?? '')
  const [brokerage, setBrokerage] = useState(p?.brokerage ?? '')
  const [internalNotes, setInternalNotes] = useState(p?.internalNotes ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deposit, setDeposit] = useState(String(p?.deposit ?? ''))
  const [showMore, setShowMore] = useState(!!p)
  /** Every photo, saved or new, in the order shown. The first is the main one. */
  const [order, setOrder] = useState(p?.photoIds ?? [])
  const [added, setAdded] = useState<{ id: string; blob: Blob; url: string }[]>([])
  const [photoError, setPhotoError] = useState('')
  const [busy, setBusy] = useState(false)

  /** Replaces the form's details with what the message says. The broker checks before saving. */
  function fill(message: string) {
    const r = parseOwnerReply(message, areas)
    const t = r.transaction ?? 'buy'
    setName(r.name ?? '')
    setTransaction(t)
    setLocality(r.locality ?? '')
    setBhk(r.bhk ? [r.bhk] : [])
    setPrice(r.price ? String(t === 'buy' ? r.price / 100_000 : r.price) : '')
    setParking(yesNo(r.parking))
    setReady(yesNo(r.readyToMove))
    setFurnishing(r.furnishing ?? '')
    setCarpet(String(r.carpet ?? ''))
    setFloor(String(r.floor ?? ''))
    setTotalFloors(String(r.totalFloors ?? ''))
    setDeposit(String(r.deposit ?? ''))
    setOwnerName(r.ownerName ?? '')
    setOwnerPhone(r.ownerPhone ?? '')
    setInternalNotes(message.trim())
    setErrors({})
    setShowMore(true)
    const missing = [!r.name && 'society name', !r.locality && 'locality', !r.bhk && 'BHK', !r.price && 'price'].filter(Boolean)
    return missing.length ? `Please add: ${missing.join(', ')}.` : 'Form filled. Check it, then save.'
  }

  async function addPhotos(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    setPhotoError('')
    setBusy(true)
    for (const file of files) {
      try {
        const blob = await compressPhoto(file)
        const id = newId()
        setAdded((list) => [...list, { id, blob, url: URL.createObjectURL(blob) }])
        setOrder((list) => [...list, id])
      } catch {
        setPhotoError(`Could not read ${file.name}. Try a JPG or PNG photo.`)
      }
    }
    setBusy(false)
  }

  const digits = normalizePhone(ownerPhone)
  const sameOwner = properties.filter((x) => x.id !== p?.id && digits && normalizePhone(x.ownerPhone ?? '') === digits)
  const rupees = Math.round(Number(price) * (transaction === 'buy' ? 100_000 : 1))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = 'Enter the society or a label.'
    if (!locality) next.locality = 'Pick a locality.'
    if (!bhk.length) next.bhk = 'Pick a size.'
    if (!(rupees > 0)) next.price = 'Enter the price.'
    if (mapLink.trim() && !mapUrl(mapLink)) next.map = 'Paste a link that starts with https://'
    setErrors(next)
    if (next.map) setShowMore(true)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      await Promise.all(added.filter((a) => order.includes(a.id)).map((a) => putPhoto(a.id, a.blob)))
    } catch {
      setPhotoError('Could not store the photos on this device. Remove them to save the property.')
      setBusy(false)
      return
    }
    for (const id of p?.photoIds ?? []) if (!order.includes(id)) void deletePhoto(id).catch(() => {})
    onSaved(
      saveProperty({
        ...p,
        name: name.trim(),
        transaction,
        propertyType: 'apartment',
        city: 'Pune',
        locality,
        bhk: bhk[0],
        price: rupees,
        status,
        parking: fromYesNo(parking),
        readyToMove: fromYesNo(ready),
        furnishing: furnishing || undefined,
        carpet: num(carpet),
        floor: num(floor),
        totalFloors: num(totalFloors),
        landmark,
        mapLink: mapUrl(mapLink),
        ownerName,
        ownerPhone,
        brokerage,
        internalNotes,
        deposit: transaction === 'rent' ? num(deposit) : undefined,
        photoIds: order,
        verifiedAt: p?.verifiedAt ?? new Date().toISOString(),
      }),
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {!p && <PasteForm who="owner" blank={ownerForm(signature(settings))} onFill={fill} />}
      <Field label="Society or listing label" error={errors.name}>
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Chips single label="For" value={[transaction]} options={[['buy', 'Sale'], ['rent', 'Rent']]}
        onChange={([t]) => { setTransaction(t); setPrice('') }} />
      <Chips single label="Locality" value={locality ? [locality] : []} error={errors.locality}
        options={areas.map((l) => [l, l] as const)} onChange={([l]) => setLocality(l)} />
      <Chips single label="BHK" value={bhk} onChange={setBhk} error={errors.bhk}
        options={[[1, '1'], [2, '2'], [3, '3'], [4, '4']]} />
      <Field label={transaction === 'buy' ? 'Asking price (₹ lakh)' : 'Monthly rent (₹)'} error={errors.price}>
        <Input type="number" inputMode="decimal" min="0" value={price} onChange={(e) => setPrice(e.target.value)} />
        {rupees > 0 && <span className="text-sm text-muted-foreground">{formatInr(rupees)}</span>}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <YesNo label="Parking" value={parking} onChange={setParking} />
        <YesNo label="Ready to move" value={ready} onChange={setReady} />
      </div>
      {p && (
        <Field label="Status">
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as PropertyStatus)}>
            {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </NativeSelect>
        </Field>
      )}

      <div className="space-y-2">
        <p className="text-sm font-medium">Photos</p>
        <div className="flex flex-wrap gap-2">
          {order.map((id, i) => {
            const fresh = added.find((a) => a.id === id)
            return (
              <Thumb key={id} onRemove={() => setOrder(order.filter((x) => x !== id))}>
                <button type="button" className="press block" onClick={() => setOrder([id, ...order.filter((x) => x !== id)])}
                  aria-label={i ? `Make photo ${i + 1} the main one` : 'Main photo'}>
                  {fresh
                    ? <img src={fresh.url} alt="" className="size-20 rounded-2xl object-cover" />
                    : <Photo id={id} alt="" className="size-20 rounded-2xl" />}
                </button>
                {i < 3 && (
                  <span className="pointer-events-none absolute bottom-1 left-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                    {i ? i + 1 : 'Main'}
                  </span>
                )}
              </Thumb>
            )
          })}
          <label className="press flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-input bg-card text-xs font-semibold text-primary focus-within:border-primary">
            <ImagePlus className="size-6" aria-hidden />
            Add
            <input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} />
          </label>
        </div>
        {order.length > 1 && <p className="text-[13px] text-muted-foreground">Tap a photo to make it the main one. The first 3 go on the WhatsApp picture.</p>}
        {photoError && <p role="alert" className="text-sm text-destructive">{photoError}</p>}
      </div>

      <details className="space-y-4 rounded-lg border p-3" open={showMore} onToggle={(e) => setShowMore(e.currentTarget.open)}>
        <summary className="cursor-pointer text-sm font-medium">Additional details</summary>
        <Field label="Carpet area (sq. ft.)">
          <Input type="number" inputMode="numeric" value={carpet} onChange={(e) => setCarpet(e.target.value)} />
        </Field>
        {transaction === 'rent' && (
          <Field label="Deposit (₹)"><Input type="number" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value)} /></Field>
        )}
        <Field label="Furnishing">
          <NativeSelect value={furnishing} onChange={(e) => setFurnishing(e.target.value as Furnishing | '')}>
            <option value="">Not confirmed</option>
            <option value="furnished">Furnished</option>
            <option value="semi">Semi-furnished</option>
            <option value="unfurnished">Unfurnished</option>
          </NativeSelect>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Floor"><Input type="number" value={floor} onChange={(e) => setFloor(e.target.value)} /></Field>
          <Field label="Total floors"><Input type="number" value={totalFloors} onChange={(e) => setTotalFloors(e.target.value)} /></Field>
        </div>
        <Field label="Landmark"><Input value={landmark} onChange={(e) => setLandmark(e.target.value)} /></Field>
        <Field label="Google Maps link (sent to customers)" error={errors.map}>
          <Input value={mapLink} onChange={(e) => setMapLink(e.target.value)} placeholder="In Maps: Share, then Copy link" />
        </Field>
        <p className="border-t pt-3 text-sm font-medium">Private: never shared with customers</p>
        <Field label="Owner name"><Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} /></Field>
        <Field label="Owner phone"><Input type="tel" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} /></Field>
        {sameOwner.length > 0 && (
          <p role="status" className="text-sm font-semibold text-[#7a4f00]">
            You already have {sameOwner.map((x) => x.name).join(', ')} from this number.
          </p>
        )}
        <Field label="Brokerage"><Input value={brokerage} onChange={(e) => setBrokerage(e.target.value)} /></Field>
        <Field label="Internal notes"><Textarea value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} /></Field>
      </details>
      <Button type="submit" className="h-11 w-full" disabled={busy}>Save and find customers</Button>
    </form>
  )
}
