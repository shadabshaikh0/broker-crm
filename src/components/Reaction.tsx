import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { touchLead, useDb } from '@/data/store'
import { PRICE_REASON } from '@/domain/matching'
import type { Lead, Property, Reaction as Said } from '@/domain/types'

const reasons = [PRICE_REASON, 'Location', 'Size', 'Building or condition', 'Other']

/** Records what a customer said about a flat, or takes it back. */
export function setReaction(lead: Lead, property: Property, verdict?: Said['verdict'], reason?: string) {
  const reactions = { ...lead.reactions }
  const at = new Date().toISOString()
  if (verdict) reactions[property.id] = { verdict, reason, price: property.price, at }
  else delete reactions[property.id]
  touchLead(lead.id, {
    reactions,
    // Hearing back from them counts as contact.
    ...(verdict && { lastContactAt: at }),
    ...(verdict === 'liked' && (lead.stage === 'new' || lead.stage === 'contacted') && { stage: 'interested' }),
  })
}

/** Shown once a customer has been sent a flat or booked to see it. */
export function Reaction({ lead, property }: { lead: Lead; property: Property }) {
  const { followUps, logs } = useDb()
  const [asking, setAsking] = useState(false)
  const said = lead.reactions?.[property.id]
  const shown =
    logs.some((l) => l.outcome !== 'not_sent' && l.leadId === lead.id && l.propertyIds.includes(property.id)) ||
    followUps.some((f) => f.type === 'visit' && f.leadId === lead.id && f.propertyId === property.id)

  if (said?.verdict === 'liked')
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#ddf3e7] py-1 pr-1 pl-3 text-sm font-bold text-[#14603f]">
        <span className="flex items-center gap-2"><ThumbsUp className="size-4" aria-hidden /> They liked it</span>
        <Button variant="ghost" onClick={() => setReaction(lead, property)}>Undo</Button>
      </div>
    )
  if (!shown) return null
  if (asking)
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium">Why not?</p>
        <div className="flex flex-wrap gap-2">
          {reasons.map((r) => (
            <Button key={r} variant="outline" onClick={() => setReaction(lead, property, 'rejected', r)}>{r}</Button>
          ))}
          <Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button>
        </div>
      </div>
    )
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">What did they say?</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11" onClick={() => setReaction(lead, property, 'liked')}><ThumbsUp aria-hidden /> Liked it</Button>
        <Button variant="outline" className="h-11" onClick={() => setAsking(true)}><ThumbsDown aria-hidden /> Not interested</Button>
      </div>
    </div>
  )
}
