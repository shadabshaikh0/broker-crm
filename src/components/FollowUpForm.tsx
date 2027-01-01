import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { newId, saveFollowUp } from '@/data/store'
import type { FollowUp } from '@/domain/types'
import { inDays, toLocalInput } from '@/lib/dates'
import { Chips, Field } from './common'
import { Pick } from './formKit'

const notes = ['Confirm visit', 'Send more flats', 'Discuss price', 'Collect documents']

export function FollowUpForm({ leadId, followUp, onSaved }: { leadId: string; followUp?: FollowUp; onSaved: () => void }) {
  const [type, setType] = useState<FollowUp['type']>(followUp?.type ?? 'call')
  const [due, setDue] = useState(toLocalInput(followUp ? new Date(followUp.due) : inDays(1)))
  const [note, setNote] = useState(followUp?.note ?? '')

  // This evening is offered only while it is still ahead.
  const times: [string, Date][] = [
    ...(new Date().getHours() < 18 ? [['Today, 6 pm', inDays(0, 18)] as [string, Date]] : []),
    ['Tomorrow', inDays(1)], ['In 3 days', inDays(3)], ['Next week', inDays(7)],
  ]

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!due) return
    saveFollowUp({ ...followUp, id: followUp?.id ?? newId(), leadId, type, note, done: false, due: new Date(due).toISOString() })
    onSaved()
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Chips single label="Task" value={[type]} options={[['call', 'Call'], ['visit', 'Site visit']]} onChange={([t]) => setType(t)} />
      <div className="flex flex-wrap gap-2">
        {times.map(([label, at]) => (
          <Pick key={label} on={due === toLocalInput(at)} onClick={() => setDue(toLocalInput(at))}>{label}</Pick>
        ))}
      </div>
      <Field label="When">
        <Input type="datetime-local" required value={due} onChange={(e) => setDue(e.target.value)} />
      </Field>
      <Field label="Note">
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        {notes.map((n) => (
          <Pick key={n} on={note === n} onClick={() => setNote(note === n ? '' : n)}>{n}</Pick>
        ))}
      </div>
      <Button type="submit" className="h-11 w-full">Save follow-up</Button>
    </form>
  )
}
