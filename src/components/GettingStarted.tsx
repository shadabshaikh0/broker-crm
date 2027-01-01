import { Check, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Row } from '@/components/common'
import { useDb } from '@/data/store'
import { matchesForLead } from '@/domain/matching'
import { cn } from '@/lib/utils'

/** The first three things to do, shown until all are done. */
export function GettingStarted() {
  const { leads, properties, logs, settings } = useDb()
  const ready = leads.find((l) => matchesForLead(l, properties, settings).length)
  const steps = [
    { title: 'Add a customer', hint: 'Someone looking for a flat', done: leads.length > 0, to: '/leads?add=1' },
    { title: 'Add a flat', hint: 'One you can show', done: properties.length > 0, to: '/properties?add=1' },
    {
      title: 'Send a flat on WhatsApp',
      hint: ready ? `${ready.name} has a match` : 'Open a customer who has a matching flat',
      done: logs.some((l) => l.outcome !== 'not_sent'),
      to: ready ? `/leads/${ready.id}` : '/leads',
    },
  ]
  const done = steps.filter((s) => s.done).length
  if (done === steps.length) return null
  return (
    <Row className="gap-1 p-3">
      <h2 className="px-1 text-base font-bold">Get started <span className="text-muted-foreground">({done} of {steps.length})</span></h2>
      <ol>
        {steps.map((s, i) => (
          <li key={s.title}>
            <Link to={s.to} className="press flex min-h-14 items-center gap-3 rounded-2xl px-1">
              <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                s.done ? 'bg-primary text-primary-foreground' : 'bg-secondary text-primary')}>
                {s.done ? <Check className="size-4" aria-label="Done" /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block text-[15px] font-bold', s.done && 'text-muted-foreground line-through')}>{s.title}</span>
                {!s.done && <span className="block text-sm text-muted-foreground">{s.hint}</span>}
              </span>
              {!s.done && <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
            </Link>
          </li>
        ))}
      </ol>
    </Row>
  )
}
