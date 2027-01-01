import { Plus } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { saveSettings, useDb } from '@/data/store'
import type { Strictness, Transaction } from '@/domain/types'
import { cn } from '@/lib/utils'
import { Chips } from './common'

/** After a failed save, brings the first problem into view. */
export function showFirstError(form: HTMLFormElement) {
  // After React has drawn the messages.
  setTimeout(() => {
    const box = form.querySelector('[role=alert]')?.closest('label, fieldset, [data-field]')
    box?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    box?.querySelector<HTMLElement>('input, select, textarea, button')?.focus({ preventScroll: true })
  })
}

/** The keyboard's Next key moves down the form instead of saving it half filled. */
export function nextOnEnter(e: KeyboardEvent<HTMLFormElement>) {
  const target = e.target as HTMLElement
  if (e.key !== 'Enter' || !(target instanceof HTMLInputElement)) return
  e.preventDefault()
  const fields = [...e.currentTarget.querySelectorAll<HTMLElement>('input:not([type=checkbox]):not([type=file]), textarea')]
    .filter((f) => f.offsetParent)
  const next = fields[fields.indexOf(target) + 1]
  if (next) next.focus()
  else target.blur()
}

export function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cn('press min-h-11 rounded-full border px-4 text-sm font-semibold',
        on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card')}>
      {children}
    </button>
  )
}

const amounts: Record<Transaction, [string, string][]> = {
  buy: [['50', '₹50L'], ['75', '₹75L'], ['100', '₹1Cr'], ['150', '₹1.5Cr']],
  rent: [['15000', '₹15k'], ['20000', '₹20k'], ['25000', '₹25k'], ['35000', '₹35k']],
}

/** Common budgets and prices, in the unit the box beside them takes. */
export function AmountPicks({ transaction, value, onPick }: { transaction: Transaction; value: string; onPick: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {amounts[transaction].map(([amount, label]) => (
        <Pick key={amount} on={value === amount} onClick={() => onPick(amount)}>{label}</Pick>
      ))}
    </div>
  )
}

export function Rule({ label, value, onChange }: { label: string; value: Strictness; onChange: (v: Strictness) => void }) {
  return (
    <div role="group" aria-label={`${label}: how strict`} className="flex flex-wrap items-center gap-2">
      <span className="mr-auto text-sm">{label}</span>
      <Pick on={value === 'mandatory'} onClick={() => onChange('mandatory')}>Must have</Pick>
      <Pick on={value === 'flexible'} onClick={() => onChange('flexible')}>Nice to have</Pick>
    </div>
  )
}

/** Area buttons, with a way to add one without leaving the form. */
export function AreaChips(props: {
  label: string
  value: string[]
  onChange: (v: string[]) => void
  single?: boolean
  error?: string
}) {
  const { settings } = useDb()
  const [adding, setAdding] = useState(false)
  const [area, setArea] = useState('')

  function add() {
    const typed = area.trim().replace(/\s+/g, ' ')
    if (typed) {
      const known = settings.localities.find((l) => l.toLowerCase() === typed.toLowerCase())
      const name = known ?? typed
      if (!known) saveSettings({ ...settings, localities: [...settings.localities, name] })
      props.onChange(props.single ? [name] : [...new Set([...props.value, name])])
    }
    setArea('')
    setAdding(false)
  }

  return (
    <div data-field className="space-y-2">
      <Chips {...props} options={settings.localities.map((l) => [l, l] as const)} />
      {adding ? (
        <div className="flex gap-2">
          <Input aria-label="New area" autoFocus autoCapitalize="words" enterKeyHint="done" placeholder="Area name" value={area}
            onChange={(e) => setArea(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              e.stopPropagation()
              add()
            }} />
          <Button type="button" className="h-11 px-5 font-bold" onClick={add}>Add</Button>
        </div>
      ) : (
        <Button type="button" variant="ghost" className="h-11 px-2 font-bold text-primary" onClick={() => setAdding(true)}>
          <Plus aria-hidden /> Area
        </Button>
      )}
    </div>
  )
}

/** Says why a new form already has something in it. */
export function Resumed({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-secondary py-1 pr-1 pl-4 text-sm font-semibold">
      <span>Continuing where you left off</span>
      <Button type="button" variant="ghost" className="h-11 font-bold text-primary" onClick={onClear}>Start again</Button>
    </div>
  )
}
