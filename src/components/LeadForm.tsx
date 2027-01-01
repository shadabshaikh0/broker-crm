import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { saveLead, useDb } from '@/data/store'
import { formatInr } from '@/domain/format'
import { customerForm, parseRequirement } from '@/domain/forms'
import type { Furnishing, Lead, Strictness, Transaction } from '@/domain/types'
import { normalizePhone, signature } from '@/domain/whatsapp'
import { Chips, Field } from './common'
import { PasteForm } from './PasteForm'

/** Buy budgets are typed in lakh, rents in rupees. */
const unit = (t: Transaction) => (t === 'buy' ? 100_000 : 1)

function Rule({ value, onChange }: { value: Strictness; onChange: (v: Strictness) => void }) {
  return (
    <NativeSelect aria-label="How strict" value={value} onChange={(e) => onChange(e.target.value as Strictness)}>
      <option value="mandatory">Must have</option>
      <option value="flexible">Flexible</option>
    </NativeSelect>
  )
}

export function LeadForm({ lead, onSaved }: { lead?: Lead; onSaved: (id: string) => void }) {
  const { settings, leads } = useDb()
  const areas = settings.localities
  const r = lead?.requirement
  const [name, setName] = useState(lead?.name ?? '')
  const [phone, setPhone] = useState(lead ? `+${lead.phone}` : '')
  const [transaction, setTransaction] = useState<Transaction>(r?.transaction ?? 'buy')
  const [localities, setLocalities] = useState<string[]>(r?.localities ?? [])
  const [bhks, setBhks] = useState<number[]>(r?.bhks ?? [])
  const [max, setMax] = useState(r ? String(r.maxBudget / unit(r.transaction)) : '')
  const [min, setMin] = useState(r?.minBudget ? String(r.minBudget / unit(r.transaction)) : '')
  const [strictBudget, setStrictBudget] = useState(r?.strictBudget ?? false)
  const [parking, setParking] = useState(r?.parking ?? false)
  const [parkingRule, setParkingRule] = useState<Strictness>(r?.parkingRule ?? 'mandatory')
  const [ready, setReady] = useState(r?.readyToMove ?? false)
  const [readyRule, setReadyRule] = useState<Strictness>(r?.possessionRule ?? 'mandatory')
  const [furnishing, setFurnishing] = useState<Furnishing | ''>(r?.furnishing ?? '')
  const [furnishingRule, setFurnishingRule] = useState<Strictness>(r?.furnishingRule ?? 'flexible')
  const [carpet, setCarpet] = useState(r?.minCarpet ? String(r.minCarpet) : '')
  const [carpetRule, setCarpetRule] = useState<Strictness>(r?.carpetRule ?? 'flexible')
  const [source, setSource] = useState(lead?.source ?? '')
  const [notes, setNotes] = useState(lead?.notes ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [showMore, setShowMore] = useState(!!lead)
  const maxRupees = Math.round(Number(max) * unit(transaction))
  const digits = normalizePhone(phone)
  const twin = leads.find((l) => l.id !== lead?.id && digits && normalizePhone(l.phone) === digits)

  /** Replaces the fields with what the reply says. The broker checks before saving. */
  function fill(reply: string) {
    const r = parseRequirement(reply, areas)
    const t = r.transaction ?? 'buy'
    setName(r.name ?? '')
    setPhone(r.phone ?? '')
    setTransaction(t)
    setLocalities(r.localities)
    setBhks(r.bhks)
    setMax(r.maxBudget ? String(r.maxBudget / unit(t)) : '')
    setMin('')
    setParking(r.parking ?? false)
    setReady(r.readyToMove ?? false)
    setNotes(reply.trim())
    setErrors({})
    setShowMore(true)
    const missing = [!r.name && 'name', !r.phone && 'mobile number', !r.localities.length && 'area',
      !r.bhks.length && 'BHK', !r.maxBudget && 'budget'].filter(Boolean)
    return [
      missing.length ? `Please add: ${missing.join(', ')}.` : 'Form filled. Check it, then save.',
      r.otherAreas ? `Not in your areas: ${r.otherAreas}. Add them in Settings if you deal there.` : '',
    ].filter(Boolean).join(' ')
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = 'Enter a name.'
    if (!digits) next.phone = 'Enter a 10-digit mobile, or + and the country code.'
    if (!localities.length) next.localities = 'Pick at least one locality.'
    if (!bhks.length) next.bhks = 'Pick at least one size.'
    if (!(maxRupees > 0)) next.max = 'Enter the maximum budget.'
    else if (Number(min) * unit(transaction) > maxRupees) next.min = 'Minimum is above the maximum.'
    setErrors(next)
    if (Object.keys(next).length) return
    onSaved(
      saveLead({
        ...lead,
        name: name.trim(),
        phone: digits!,
        stage: lead?.stage ?? 'new',
        paused: lead?.paused ?? false,
        archived: lead?.archived ?? false,
        source,
        notes,
        requirement: {
          transaction,
          propertyType: 'apartment',
          localities,
          bhks,
          maxBudget: maxRupees,
          minBudget: Number(min) > 0 ? Math.round(Number(min) * unit(transaction)) : undefined,
          strictBudget,
          parking,
          parkingRule,
          readyToMove: ready,
          possessionRule: readyRule,
          furnishing: furnishing || undefined,
          furnishingRule,
          minCarpet: Number(carpet) > 0 ? Number(carpet) : undefined,
          carpetRule,
        },
      }),
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {!lead && <PasteForm who="customer" blank={customerForm(signature(settings))} onFill={fill} />}
      <Field label="Name" error={errors.name}>
        <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
      </Field>
      <Field label="Mobile number" error={errors.phone}>
        <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" />
      </Field>
      {twin && <p role="status" className="text-sm font-semibold text-[#7a4f00]">You already have {twin.name} with this number.</p>}
      <Chips single label="Looking to" value={[transaction]}
        options={[['buy', 'Buy'], ['rent', 'Rent']]}
        onChange={([t]) => { setTransaction(t); setMax(''); setMin('') }} />
      <Chips label="Localities" value={localities} onChange={setLocalities} error={errors.localities}
        options={areas.map((l) => [l, l] as const)} />
      <Chips label="BHK" value={bhks} onChange={setBhks} error={errors.bhks}
        options={[[1, '1'], [2, '2'], [3, '3'], [4, '4']]} />
      <Field label={transaction === 'buy' ? 'Maximum budget (₹ lakh)' : 'Maximum monthly rent (₹)'} error={errors.max}>
        <Input type="number" inputMode="decimal" min="0" value={max} onChange={(e) => setMax(e.target.value)} />
        {maxRupees > 0 && <span className="text-sm text-muted-foreground">{formatInr(maxRupees)}</span>}
      </Field>

      <details className="space-y-4 rounded-lg border p-3" open={showMore} onToggle={(e) => setShowMore(e.currentTarget.open)}>
        <summary className="cursor-pointer text-sm font-medium">Additional details</summary>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input type="checkbox" checked={strictBudget} onChange={(e) => setStrictBudget(e.target.checked)} />
          Strict maximum: never show anything above it
        </label>
        <Field label={transaction === 'buy' ? 'Minimum budget (₹ lakh)' : 'Minimum rent (₹)'} error={errors.min}>
          <Input type="number" inputMode="decimal" min="0" value={min} onChange={(e) => setMin(e.target.value)} />
        </Field>
        <div className="flex items-center justify-between gap-2">
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={parking} onChange={(e) => setParking(e.target.checked)} />
            Needs parking
          </label>
          {parking && <Rule value={parkingRule} onChange={setParkingRule} />}
        </div>
        <div className="flex items-center justify-between gap-2">
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={ready} onChange={(e) => setReady(e.target.checked)} />
            Ready to move
          </label>
          {ready && <Rule value={readyRule} onChange={setReadyRule} />}
        </div>
        <Field label="Furnishing">
          <div className="flex gap-2">
            <NativeSelect value={furnishing} onChange={(e) => setFurnishing(e.target.value as Furnishing | '')}>
              <option value="">Any</option>
              <option value="furnished">Furnished</option>
              <option value="semi">Semi-furnished</option>
              <option value="unfurnished">Unfurnished</option>
            </NativeSelect>
            {furnishing && <Rule value={furnishingRule} onChange={setFurnishingRule} />}
          </div>
        </Field>
        <Field label="Minimum carpet area (sq. ft.)">
          <div className="flex gap-2">
            <Input type="number" inputMode="numeric" min="0" value={carpet} onChange={(e) => setCarpet(e.target.value)} />
            {carpet && <Rule value={carpetRule} onChange={setCarpetRule} />}
          </div>
        </Field>
        <Field label="Source">
          <Input value={source} onChange={(e) => setSource(e.target.value)} />
        </Field>
        <Field label="Notes">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </details>
      <Button type="submit" className="h-11 w-full">Save and see matches</Button>
    </form>
  )
}
