import { CalendarClock, Check, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { saveFollowUp, useDb } from '@/data/store'
import { followUpStatus } from '@/domain/status'
import type { FollowUp } from '@/domain/types'
import { normalizePhone } from '@/domain/whatsapp'
import { formatDue } from '@/lib/dates'
import { Panel } from './common'
import { offerUndo } from './Undo'
import { FollowUpForm } from './FollowUpForm'
import { StatusCard } from './StatusCard'

export function FollowUpRow({ f }: { f: FollowUp }) {
  const { leads, properties } = useDb()
  const lead = leads.find((l) => l.id === f.leadId)
  const property = properties.find((p) => p.id === f.propertyId)
  const [editing, setEditing] = useState(false)
  if (!lead) return null
  const digits = normalizePhone(lead.phone)
  const status = f.done
    ? { tone: 'grey' as const, label: 'Done', detail: formatDue(f.due), group: '' }
    : followUpStatus(f)
  return (
    <StatusCard status={status}>
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <Link to={`/leads/${lead.id}`} className="font-bold underline-offset-4 hover:underline">{lead.name}</Link>
          <p className="text-sm text-muted-foreground">
            {f.type === 'call' ? 'Call' : 'Site visit'}{property ? ` to ${property.name}` : ''}
          </p>
          {f.note && <p className="text-sm">{f.note}</p>}
        </div>
        {!f.done && (
          <div className="flex flex-wrap gap-2 *:h-11 *:flex-1 *:font-bold">
            {digits && <Button asChild variant="outline"><a href={`tel:+${digits}`}><Phone aria-hidden /> Call</a></Button>}
            <Button variant="outline" onClick={() => setEditing(true)}><CalendarClock aria-hidden /> Change</Button>
            <Button onClick={() => {
              saveFollowUp({ ...f, done: true })
              offerUndo(`Done: ${lead.name}`, () => saveFollowUp(f))
            }}><Check aria-hidden /> Done</Button>
          </div>
        )}
      </div>
      <Panel compact open={editing} onClose={() => setEditing(false)} title={`Reschedule: ${lead.name}`}>
        <FollowUpForm leadId={lead.id} followUp={f} onSaved={() => setEditing(false)} />
      </Panel>
    </StatusCard>
  )
}
