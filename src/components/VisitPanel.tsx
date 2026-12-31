import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { newId, saveFollowUp, touchLead, useDb } from '@/data/store'
import type { Lead, Property } from '@/domain/types'
import { signature, visitMessage } from '@/domain/whatsapp'
import { inDays, toLocalInput } from '@/lib/dates'
import { Field } from './common'
import { MessageBox } from './MessageBox'

export function VisitPanel({ lead, property, onDone }: { lead: Lead; property: Property; onDone: () => void }) {
  const { settings } = useDb()
  const [when, setWhen] = useState(toLocalInput(inDays(1)))
  const [booked, setBooked] = useState('')

  function book(e: FormEvent) {
    e.preventDefault()
    if (!when) return
    const due = new Date(when).toISOString()
    saveFollowUp({ id: newId(), leadId: lead.id, propertyId: property.id, type: 'visit', due, done: false })
    if (['new', 'contacted', 'interested'].includes(lead.stage)) touchLead(lead.id, { stage: 'visit' })
    setBooked(due)
  }

  if (booked)
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium">Visit booked. Send {lead.name} the confirmation:</p>
        <MessageBox phone={lead.phone} initial={visitMessage(lead.name, property, booked, signature(settings))} />
        <Button variant="ghost" className="w-full" onClick={onDone}>Done</Button>
      </div>
    )

  return (
    <form onSubmit={book} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {([['Today, 6 pm', 0, 18], ['Tomorrow, 11 am', 1, 11], ['Tomorrow, 6 pm', 1, 18]] as const).map(([label, days, hour]) => (
          <Button key={label} type="button" variant="outline" size="sm" onClick={() => setWhen(toLocalInput(inDays(days, hour)))}>
            {label}
          </Button>
        ))}
      </div>
      <Field label="Visit date and time">
        <Input type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} />
      </Field>
      <Button type="submit" className="h-11 w-full">Book visit</Button>
    </form>
  )
}
