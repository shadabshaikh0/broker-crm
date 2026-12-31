import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { saveFollowUp, useDb } from '@/data/store'
import type { FollowUp } from '@/domain/types'
import { formatDue } from '@/lib/dates'
import { Panel, Row } from './common'
import { FollowUpForm } from './FollowUpForm'

export function FollowUpRow({ f }: { f: FollowUp }) {
  const { leads, properties } = useDb()
  const lead = leads.find((l) => l.id === f.leadId)
  const property = properties.find((p) => p.id === f.propertyId)
  const [editing, setEditing] = useState(false)
  if (!lead) return null
  const overdue = !f.done && new Date(f.due) < new Date()
  return (
    <Row>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link to={`/leads/${lead.id}`} className="font-medium underline-offset-4 hover:underline">{lead.name}</Link>
          <p className={overdue ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
            {overdue ? 'Overdue · ' : ''}{f.type === 'call' ? 'Call' : 'Site visit'}{property ? ` to ${property.name}` : ''} · {formatDue(f.due)}
          </p>
          {f.note && <p className="text-sm">{f.note}</p>}
        </div>
        {!f.done && (
          <div className="flex gap-2">
            <Button asChild variant="outline" className="h-10"><a href={`tel:+${lead.phone}`}>Call</a></Button>
            <Button variant="outline" className="h-10" onClick={() => setEditing(true)}>Reschedule</Button>
            <Button className="h-10" onClick={() => saveFollowUp({ ...f, done: true })}>Done</Button>
          </div>
        )}
      </div>
      <Panel compact open={editing} onClose={() => setEditing(false)} title={`Reschedule: ${lead.name}`}>
        <FollowUpForm leadId={lead.id} followUp={f} onSaved={() => setEditing(false)} />
      </Panel>
    </Row>
  )
}
