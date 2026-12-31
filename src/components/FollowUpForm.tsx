import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { newId, saveFollowUp } from '@/data/store'
import type { FollowUp } from '@/domain/types'
import { inDays, toLocalInput } from '@/lib/dates'
import { Chips, Field } from './common'

export function FollowUpForm({ leadId, followUp, onSaved }: { leadId: string; followUp?: FollowUp; onSaved: () => void }) {
  const [type, setType] = useState<FollowUp['type']>(followUp?.type ?? 'call')
  const [due, setDue] = useState(toLocalInput(followUp ? new Date(followUp.due) : inDays(1)))
  const [note, setNote] = useState(followUp?.note ?? '')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!due) return
    saveFollowUp({ ...followUp, id: followUp?.id ?? newId(), leadId, type, note, done: false, due: new Date(due).toISOString() })
    onSaved()
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Chips single label="Task" value={[type]} options={[['call', 'Call'], ['visit', 'Site visit']]} onChange={([t]) => setType(t)} />
      <div className="flex gap-2">
        {([['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7]] as const).map(([label, days]) => (
          <Button key={days} type="button" variant="outline" size="sm" onClick={() => setDue(toLocalInput(inDays(days)))}>
            {label}
          </Button>
        ))}
      </div>
      <Field label="When">
        <Input type="datetime-local" required value={due} onChange={(e) => setDue(e.target.value)} />
      </Field>
      <Field label="Note">
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <Button type="submit" className="h-11 w-full">Save follow-up</Button>
    </form>
  )
}
