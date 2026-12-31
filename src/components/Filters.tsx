import { SlidersHorizontal, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Chips, Field, Panel } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Sort } from '@/domain/search'
import type { Transaction } from '@/domain/types'

// Kept while the app is open, so going into a lead or flat and back does not lose the search.
const remembered = new Map<string, unknown>()

export function useRemembered<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => (remembered.get(key) as T) ?? initial)
  return [
    value,
    (patch: Partial<T>) =>
      setValue((old) => {
        const next = { ...old, ...patch }
        remembered.set(key, next)
        return next
      }),
  ] as const
}

export interface Active { label: string; remove: () => void }
/** A filter that is one tap away, under the search box. */
export interface Quick { label: string; on: boolean; toggle: () => void }

export const toggled = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

export function SearchBar(props: {
  label: string
  placeholder: string
  query: string
  onQuery: (q: string) => void
  sort: Sort
  onSort: (s: Sort) => void
  priceLabel: string
  active: Active[]
  quick: Quick[]
  onClear: () => void
  found: number
  /** The choices inside the filter sheet. */
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  // Quick filters show their own state, so only the others need a tag.
  const others = props.active.filter((a) => !props.quick.some((q) => q.label === a.label))
  const pill = 'press flex min-h-11 shrink-0 items-center gap-1 rounded-full border px-4 text-sm font-semibold'
  const sorts: [Sort, string][] = [
    ['newest', 'Newest'], ['low', `${props.priceLabel}: low first`], ['high', `${props.priceLabel}: high first`], ['name', 'Name A–Z'],
  ]
  return (
    <div className="space-y-2">
      <Input type="search" aria-label={props.label} placeholder={props.placeholder} value={props.query}
        onChange={(e) => props.onQuery(e.target.value)} />
      {/* Scrolls sideways on a phone so the list starts near the top. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        <button type="button" className={`${pill} bg-card font-bold`} onClick={() => setOpen(true)}>
          <SlidersHorizontal className="size-4" aria-hidden /> Filters{others.length > 0 && ` (${others.length})`}
        </button>
        {props.active.length > 0 && (
          <button type="button" className={`${pill} border-transparent text-primary`} onClick={props.onClear}>Clear</button>
        )}
        {props.quick.map((q) => (
          <button key={q.label} type="button" aria-pressed={q.on} onClick={q.toggle}
            className={`${pill} ${q.on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card'}`}>
            {q.label}
          </button>
        ))}
      </div>
      {others.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {others.map((a) => (
            <button key={a.label} type="button" onClick={a.remove} aria-label={`Remove filter ${a.label}`}
              className="press flex min-h-9 items-center gap-1 rounded-full bg-secondary px-3 text-sm font-semibold">
              {a.label} <X className="size-3.5" aria-hidden />
            </button>
          ))}
        </div>
      )}
      <Panel compact open={open} onClose={() => setOpen(false)} title="Filters">
        <div className="space-y-4">
          {props.children}
          <Chips single label="Sort by" value={[props.sort]} options={sorts} onChange={([sort]) => props.onSort(sort)} />
          <div className="sticky bottom-0 flex gap-2 bg-background py-2">
            <Button variant="outline" className="h-11" onClick={props.onClear}>Clear all</Button>
            <Button className="h-11 flex-1 font-bold" onClick={() => setOpen(false)}>Show {props.found}</Button>
          </div>
        </div>
      </Panel>
    </div>
  )
}

export function BudgetRange(props: {
  transaction: Transaction | ''
  min: string
  max: string
  onChange: (patch: { min?: string; max?: string }) => void
}) {
  if (!props.transaction)
    return <p className="text-sm text-muted-foreground">Choose one above to filter by price.</p>
  const unit = props.transaction === 'buy' ? '₹ lakh' : '₹ per month'
  return (
    <div className="grid grid-cols-2 gap-2">
      <Field label={`From (${unit})`}>
        <Input type="number" inputMode="decimal" min="0" value={props.min} onChange={(e) => props.onChange({ min: e.target.value })} />
      </Field>
      <Field label={`To (${unit})`}>
        <Input type="number" inputMode="decimal" min="0" value={props.max} onChange={(e) => props.onChange({ max: e.target.value })} />
      </Field>
    </div>
  )
}

export const BHK_OPTIONS = [[1, '1'], [2, '2'], [3, '3'], [4, '4']] as const

/** "₹ 50 to 80 lakh" and the like, for the removable chip. */
export function rangeLabel(transaction: Transaction | '', min: string, max: string) {
  const unit = transaction === 'buy' ? ' lakh' : '/month'
  if (min && max) return `₹${min}–${max}${unit}`
  if (min) return `From ₹${min}${unit}`
  return `Up to ₹${max}${unit}`
}

/** One removable chip for each chosen value. */
export const chosen = <T,>(values: T[], label: (v: T) => string, set: (next: T[]) => void): Active[] =>
  values.map((v) => ({ label: label(v), remove: () => set(values.filter((x) => x !== v)) }))
