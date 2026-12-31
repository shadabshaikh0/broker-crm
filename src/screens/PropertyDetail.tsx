import { Check } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ActionRow, ContactButtons } from '@/components/Actions'
import { Empty, KindBadge, Page, Panel, Row } from '@/components/common'
import { Photo } from '@/components/Photo'
import { VisitPanel } from '@/components/VisitPanel'
import { VisitButton } from '@/components/VisitButton'
import { PropertyForm } from '@/components/PropertyForm'
import { StatusBand } from '@/components/StatusCard'
import { Button } from '@/components/ui/button'
import { touchProperty, useDb } from '@/data/store'
import { formatPrice } from '@/domain/format'
import { matchesForProperty, type MatchKind } from '@/domain/matching'
import { isUnchecked, propertyStatus } from '@/domain/status'
import { formatDue } from '@/lib/dates'

const groups: [MatchKind, string][] = [['exact', 'Exact matches'], ['near', 'Near matches'], ['verify', 'Needs verification']]

export function PropertyDetail() {
  const { id } = useParams()
  const { properties, leads, followUps, settings } = useDb()
  const [visitFor, setVisitFor] = useState('')
  const property = properties.find((p) => p.id === id)
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(params.has('edit'))

  if (!property) return <Empty>Property not found. <Link to="/properties" className="underline">Back to properties</Link></Empty>
  const matches = matchesForProperty(property, leads, settings)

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
            onClick={() => touchProperty(property.id, { verifiedAt: new Date().toISOString() })}>
            <Check aria-hidden /> Still available
          </Button>
        )}
      </ActionRow>
      <p className="text-center text-[13px] text-muted-foreground">
        Availability last checked: {property.verifiedAt ? formatDue(property.verifiedAt) : 'never'}
      </p>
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
                <VisitButton followUps={followUps} leadId={lead.id} propertyId={property.id} onBook={() => setVisitFor(lead.id)} />
              </Row>
            ))}
          </section>
        )
      })}
      <Panel compact open={!!visitFor} onClose={() => setVisitFor('')} title={`Visit to ${property.name}`}>
        {leads.filter((l) => l.id === visitFor).map((l) => (
          <VisitPanel key={l.id} lead={l} property={property} onDone={() => setVisitFor('')} />
        ))}
      </Panel>
      <Panel open={editing} onClose={() => setEditing(false)} title="Edit property">
        <PropertyForm property={property} onSaved={() => setEditing(false)} />
      </Panel>
    </Page>
  )
}
