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
import { clearDraft, hasDraft, useKept } from '@/lib/draft'
import { Chips, Field, SaveBar } from './common'
import { AmountPicks, AreaChips, nextOnEnter, Resumed, Rule, showFirstError } from './formKit'
import { PasteForm } from './PasteForm'

/** Buy budgets are typed in lakh, rents in rupees. */
const unit = (t: Transaction) => (t === 'buy' ? 100_000 : 1)

type Props = { lead?: Lead; onSaved: (id: string) => void }

export function LeadForm(props: Props) {
  // A new round gives every field a fresh start.
  const [round, setRound] = useState(0)
  return <LeadFields key={round} {...props} onClear={() => { clearDraft('lead'); setRound(round + 1) }} />
}

function LeadFields({ lead, onSaved, onClear }: Props & { onClear: () => void }) {
  const draft = lead ? undefined : 'lead'
  const [resumed] = useState(() => !lead && hasDraft('lead'))
  const { settings, leads } = useDb()
  const areas = settings.localities
  const r = lead?.requirement
  const [name, setName] = useKept(draft, 'name', lead?.name ?? '')
  const [phone, setPhone] = useKept(draft, 'phone', lead ? `+${lead.phone}` : '')
  const [transaction, setTransaction] = useKept<Transaction>(draft, 'transaction', r?.transaction ?? 'buy')
  const [localities, setLocalities] = useKept<string[]>(draft, 'localities', r?.localities ?? [])
  const [bhks, setBhks] = useKept<number[]>(draft, 'bhks', r?.bhks ?? [])
  const [max, setMax] = useKept(draft, 'max', r ? String(r.maxBudget / unit(r.transaction)) : '')
  const [min, setMin] = useKept(draft, 'min', r?.minBudget ? String(r.minBudget / unit(r.transaction)) : '')
  const [strictBudget, setStrictBudget] = useKept(draft, 'strictBudget', r?.strictBudget ?? false)
  const [parking, setParking] = useKept(draft, 'parking', r?.parking ?? false)
  const [parkingRule, setParkingRule] = useKept<Strictness>(draft, 'parkingRule', r?.parkingRule ?? 'mandatory')
  const [ready, setReady] = useKept(draft, 'ready', r?.readyToMove ?? false)
  const [readyRule, setReadyRule] = useKept<Strictness>(draft, 'readyRule', r?.possessionRule ?? 'mandatory')
  const [furnishing, setFurnishing] = useKept<Furnishing | ''>(draft, 'furnishing', r?.furnishing ?? '')
  const [furnishingRule, setFurnishingRule] = useKept<Strictness>(draft, 'furnishingRule', r?.furnishingRule ?? 'flexible')
  const [carpet, setCarpet] = useKept(draft, 'carpet', r?.minCarpet ? String(r.minCarpet) : '')
  const [carpetRule, setCarpetRule] = useKept<Strictness>(draft, 'carpetRule', r?.carpetRule ?? 'flexible')
  const [source, setSource] = useKept(draft, 'source', lead?.source ?? '')
  const [notes, setNotes] = useKept(draft, 'notes', lead?.notes ?? '')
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
      r.otherAreas ? `Not in your areas: ${r.otherAreas}. Use + Area below if you deal there.` : '',
    ].filter(Boolean).join(' ')
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = 'Enter a name.'
    if (!digits) next.phone = 'Enter a 10-digit mobile, or + and the country code.'
    if (!localities.length) next.localities = 'Pick at least one locality.'
    if (!bhks.length) next.bhks = 'Pick at least one size.'
    if (!(maxRupees > 0)) next.max = 'Enter the maximum budget.'
    else if (Number(min) * unit(transaction) > maxRupees) next.min = 'Minimum is above the maximum.'
    setErrors(next)
    if (next.min) setShowMore(true)
    if (Object.keys(next).length) return showFirstError(e.currentTarget)
    clearDraft('lead')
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
    <form onSubmit={submit} onKeyDown={nextOnEnter} className="space-y-4" noValidate>
      {resumed && <Resumed onClear={onClear} />}
      {!lead && <PasteForm who="customer" blank={customerForm(signature(settings))} onFill={fill} />}
      <Field label="Name" error={errors.name}>
        <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" autoCapitalize="words" enterKeyHint="next" />
      </Field>
      <Field label="Mobile number" error={errors.phone}>
        <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" enterKeyHint="next" />
      </Field>
      {twin && <p role="status" className="text-sm font-semibold text-[#7a4f00]">You already have {twin.name} with this number.</p>}
      <Chips single label="Looking to" value={[transaction]}
        options={[['buy', 'Buy'], ['rent', 'Rent']]}
        onChange={([t]) => { setTransaction(t); setMax(''); setMin('') }} />
      <AreaChips label="Localities" value={localities} onChange={setLocalities} error={errors.localities} />
      <Chips label="BHK" value={bhks} onChange={setBhks} error={errors.bhks}
        options={[[1, '1'], [2, '2'], [3, '3'], [4, '4']]} />
      <Field label={transaction === 'buy' ? 'Maximum budget (₹ lakh)' : 'Maximum monthly rent (₹)'} error={errors.max}>
        <Input type="number" inputMode="decimal" min="0" value={max} onChange={(e) => setMax(e.target.value)} />
        {maxRupees > 0 && <span className="text-sm text-muted-foreground">{formatInr(maxRupees)}</span>}
      </Field>
      <AmountPicks transaction={transaction} value={max} onPick={setMax} />
      <Chips label="Needs" value={[...(parking ? ['parking'] : []), ...(ready ? ['ready'] : [])]}
        options={[['parking', 'Parking'], ['ready', 'Ready to move']]}
        onChange={(v) => { setParking(v.includes('parking')); setReady(v.includes('ready')) }} />
      {parking && <Rule label="Parking" value={parkingRule} onChange={setParkingRule} />}
      {ready && <Rule label="Ready to move" value={readyRule} onChange={setReadyRule} />}

      <details className="space-y-4 rounded-lg border p-3" open={showMore} onToggle={(e) => setShowMore(e.currentTarget.open)}>
        <summary className="cursor-pointer text-sm font-medium">Additional details</summary>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input type="checkbox" checked={strictBudget} onChange={(e) => setStrictBudget(e.target.checked)} />
          Strict maximum: never show anything above it
        </label>
        <Field label={transaction === 'buy' ? 'Minimum budget (₹ lakh)' : 'Minimum rent (₹)'} error={errors.min}>
          <Input type="number" inputMode="decimal" min="0" value={min} onChange={(e) => setMin(e.target.value)} />
        </Field>
        <Field label="Furnishing">
          <NativeSelect value={furnishing} onChange={(e) => setFurnishing(e.target.value as Furnishing | '')}>
              <option value="">Any</option>
              <option value="furnished">Furnished</option>
              <option value="semi">Semi-furnished</option>
              <option value="unfurnished">Unfurnished</option>
          </NativeSelect>
        </Field>
        {furnishing && <Rule label="Furnishing" value={furnishingRule} onChange={setFurnishingRule} />}
        <Field label="Minimum carpet area (sq. ft.)">
          <Input type="number" inputMode="numeric" min="0" value={carpet} onChange={(e) => setCarpet(e.target.value)} />
        </Field>
        {carpet && <Rule label="Carpet area" value={carpetRule} onChange={setCarpetRule} />}
        <Field label="Source">
          <Input value={source} onChange={(e) => setSource(e.target.value)} />
        </Field>
        <Field label="Notes">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </details>
      <SaveBar>
        <Button type="submit" className="h-11 w-full">Save and see matches</Button>
      </SaveBar>
    </form>
  )
}
