import { CalendarCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { FollowUp } from '@/domain/types'
import { formatDue } from '@/lib/dates'

/** "Book visit", or the time already booked for this lead and listing. */
export function VisitButton(props: { followUps: FollowUp[]; leadId: string; propertyId: string; onBook: () => void }) {
  const booked = props.followUps.find(
    (f) => !f.done && f.type === 'visit' && f.leadId === props.leadId && f.propertyId === props.propertyId,
  )
  if (booked)
    return (
      <p className="flex h-10 items-center justify-center gap-2 rounded-2xl bg-secondary text-sm font-bold text-primary">
        <CalendarCheck className="size-4" aria-hidden /> Visit: {formatDue(booked.due)}
      </p>
    )
  return (
    <Button variant="outline" className="h-10 w-full font-bold" onClick={props.onBook}>
      <CalendarCheck aria-hidden /> Book visit
    </Button>
  )
}
