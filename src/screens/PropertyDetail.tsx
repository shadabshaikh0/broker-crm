import { Check, MapPin, Send, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ActionRow, ContactButtons } from '@/components/Actions'
import { Empty, KindBadge, Page, Panel, Row } from '@/components/common'
import { Photo } from '@/components/Photo'
import { VisitPanel } from '@/components/VisitPanel'
import { VisitButton } from '@/components/VisitButton'
import { PropertyForm } from '@/components/PropertyForm'
import { MessageBox } from '@/components/MessageBox'
import { Reaction, setReaction } from '@/components/Reaction'
import { SharePanel } from '@/components/SharePanel'
import { StatusBand } from '@/components/StatusCard'
import { Button } from '@/components/ui/button'
import { offerUndo } from '@/components/Undo'
import { touchProperty, useDb } from '@/data/store'
import { formatPrice } from '@/domain/format'
import { matchesForProperty, recentDrop, type MatchKind } from '@/domain/matching'
import { isUnchecked, propertyStatus } from '@/domain/status'
import type { Property } from '@/domain/types'
import { brokerMessage, mapUrl, signature } from '@/domain/whatsapp'
import { formatDue } from '@/lib/dates'

const groups: [MatchKind, string][] = [['exact', 'Exact matches'], ['near', 'Near matches'], ['verify', 'Needs verification']]

export function PropertyDetail() {
  const { id } = useParams()
  const { properties, leads, followUps, logs, settings } = useDb()
  const [visitFor, setVisitFor] = useState('')
  const [forBrokers, setForBrokers] = useState(false)
  // The list is held in state so the pictures are not redrawn on every change.
  const [share, setShare] = useState<{ leadId: string; list: Property[] }>()
  const property = properties.find((p) => p.id === id)
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(params.has('edit'))

  if (!property) return <Empty>Property not found. <Link to="/properties" className="underline">Back to properties</Link></Empty>
  const matches = matchesForProperty(property, leads, settings)
  const turnedDown = leads.filter(
    (l) => l.reactions?.[property.id]?.verdict === 'rejected' && !matches.some((m) => m.lead.id === l.id),
  )
  const drop = recentDrop(property)
  const map = mapUrl(property.mapLink)

  return (
    <Page
      title={property.name}
      eyebrow={`${property.locality} · ${property.bhk} BHK${property.carpet ? ` · ${property.carpet} sq. ft.` : ''}`}
      subtitle={formatPrice(property)}
      action={<Button variant="outline" className="h-10" onClick={() => setEditing(true)}>Edit</Button>}
    >
      <StatusBand status={propertyStatus(property)} className="min-h-11 rounded-2xl text-sm" />
      {!!property.photoIds?.length && (
        <div className="flex snap-x gap-2 overflow-x-auto">
          {property.photoIds.map((pid, i) => (
            <Photo key={pid} id={pid} alt={`${property.name} photo ${i + 1}`} className="h-52 w-[85%] shrink-0 snap-center rounded-[22px] sm:w-80" />
          ))}
        </div>
      )}
      <ActionRow>
        <ContactButtons phone={property.ownerPhone} who="owner" />
        {property.status === 'available' && (
          <Button variant={isUnchecked(property) ? 'default' : 'outline'}
            onClick={() => {
              touchProperty(property.id, { verifiedAt: new Date().toISOString() })
              offerUndo('Marked as still available', () => touchProperty(property.id, { verifiedAt: property.verifiedAt }))
            }}>
            <Check aria-hidden /> Still available
          </Button>
        )}
      </ActionRow>
      <p className="text-center text-sm text-muted-foreground">
        Availability last checked: {property.verifiedAt ? formatDue(property.verifiedAt) : 'never'}
      </p>
      {drop && (
        <p className="rounded-2xl bg-[#fdefcf] px-4 py-2 text-sm font-bold text-[#7a4f00]">
          Price dropped from {formatPrice({ ...property, price: drop.from })}
        </p>
      )}
      {map && (
        <Button asChild variant="outline" className="h-11 w-full">
          <a href={map} target="_blank" rel="noreferrer"><MapPin aria-hidden /> Open location</a>
        </Button>
      )}
      {property.status === 'available' && (
        <Button variant="outline" className="h-11 w-full" onClick={() => setForBrokers(true)}>
          <Users aria-hidden /> Share with other brokers
        </Button>
      )}
      {!matches.length && (
        <Empty>{property.status === 'available' ? 'No interested customers yet.' : 'Only available properties are matched.'}</Empty>
      )}
      {groups.map(([kind, title]) => {
        const list = matches.filter((m) => m.kind === kind)
        if (!list.length) return null
        return (
          <section key={kind} className="stagger-grid space-y-2">
            <h2 className="font-semibold">{title}</h2>
            {list.map(({ lead, reasons }) => (
              <Row key={lead.id} className="gap-3">
                <Link to={`/leads/${lead.id}`} className="press flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium">{lead.name} <KindBadge kind={kind} /></span>
                  <span className="text-sm">{reasons.join(', ')}</span>
                  <span className="text-sm text-muted-foreground">
                    Last contact: {lead.lastContactAt ? formatDue(lead.lastContactAt) : 'not yet'}
                  </span>
                </Link>
                {kind !== 'verify' && (() => {
                  const sent = logs.find((l) => l.outcome === 'sent' && l.leadId === lead.id && l.propertyIds.includes(property.id))
                  const stale = !!sent && !!drop && sent.at < drop.at
                  return (
                    <Button variant={sent && !stale ? 'outline' : 'default'} className="h-10 w-full font-bold"
                      onClick={() => setShare({ leadId: lead.id, list: [property] })}>
                      <Send aria-hidden /> {stale ? 'Send new price' : sent ? `Sent ${formatDue(sent.at)}. Send again` : 'Send this flat'}
                    </Button>
                  )
                })()}
                <Reaction lead={lead} property={property} />
                <VisitButton followUps={followUps} leadId={lead.id} propertyId={property.id} onBook={() => setVisitFor(lead.id)} />
              </Row>
            ))}
          </section>
        )
      })}
      {turnedDown.length > 0 && <h2 className="font-semibold">Not interested</h2>}
      {turnedDown.map((l) => (
        <div key={l.id} className="flex items-center justify-between gap-2 text-sm">
          <Link to={`/leads/${l.id}`} className="min-w-0 text-muted-foreground">
            {l.name} · {l.reactions![property.id].reason}
          </Link>
          <Button variant="ghost" aria-label={`Undo for ${l.name}`} onClick={() => setReaction(l, property)}>Undo</Button>
        </div>
      ))}
      <Panel compact open={forBrokers} onClose={() => setForBrokers(false)} title="Share with other brokers"
        description="No society name, owner or location in it.">
        <MessageBox initial={brokerMessage(property, signature(settings))} openLabel="Choose chat in WhatsApp" />
      </Panel>
      <Panel compact open={!!visitFor} onClose={() => setVisitFor('')} title={`Visit to ${property.name}`}>
        {leads.filter((l) => l.id === visitFor).map((l) => (
          <VisitPanel key={l.id} lead={l} property={property} onDone={() => setVisitFor('')} />
        ))}
      </Panel>
      {leads.filter((l) => l.id === share?.leadId).map((l) => (
        <Panel key={l.id} compact open onClose={() => setShare(undefined)} title={`Message to ${l.name}`} description="Edit the draft before opening WhatsApp.">
          <SharePanel lead={l} properties={share!.list} onDone={() => setShare(undefined)} />
        </Panel>
      ))}
      <Panel open={editing} onClose={() => setEditing(false)} title="Edit property">
        <PropertyForm property={property} onSaved={() => setEditing(false)} />
      </Panel>
    </Page>
  )
}
