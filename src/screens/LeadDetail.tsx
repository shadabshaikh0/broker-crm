import { Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ActionRow, ContactButtons } from '@/components/Actions'
import { Empty, KindBadge, Page, Panel, Row, stageLabel } from '@/components/common'
import { FollowUpForm } from '@/components/FollowUpForm'
import { FollowUpRow } from '@/components/FollowUpRow'
import { LeadForm } from '@/components/LeadForm'
import { Reaction, setReaction } from '@/components/Reaction'
import { Photo } from '@/components/Photo'
import { VisitButton } from '@/components/VisitButton'
import { VisitPanel } from '@/components/VisitPanel'
import { StatusBand } from '@/components/StatusCard'
import { SharePanel } from '@/components/SharePanel'
import { Button } from '@/components/ui/button'
import { offerUndo } from '@/components/Undo'
import { NativeSelect } from '@/components/ui/native-select'
import { touchLead, useDb } from '@/data/store'
import { formatInr, formatPrice } from '@/domain/format'
import { matchesForLead, type MatchKind } from '@/domain/matching'
import { leadStatus } from '@/domain/status'
import type { Property, Stage } from '@/domain/types'
import { cn } from '@/lib/utils'
import { formatDue } from '@/lib/dates'

const groups: [MatchKind, string][] = [['exact', 'Exact matches'], ['near', 'Near matches'], ['verify', 'Verify before sharing']]

export function LeadDetail() {
  const { id } = useParams()
  const { leads, properties, followUps, logs, settings } = useDb()
  const lead = leads.find((l) => l.id === id)
  const [visitFor, setVisitFor] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [panel, setPanel] = useState<'' | 'edit' | 'share' | 'followup'>('')
  // Frozen when sharing starts, so later edits to listings do not rewrite the draft.
  const [sharing, setSharing] = useState<Property[]>([])

  useEffect(() => {
    if (id) touchLead(id, { matchesSeenAt: new Date().toISOString() })
  }, [id])

  if (!lead) return <Empty>Lead not found. <Link to="/leads" className="underline">Back to leads</Link></Empty>

  const matches = matchesForLead(lead, properties, settings)
  const chosen = matches.filter((m) => selected.includes(m.property.id)).map((m) => m.property)
  // Flats that still need checking are not offered for sharing.
  const shareable = matches.filter((m) => m.kind !== 'verify').map((m) => m.property)
  const share = (list: Property[]) => {
    setSharing(list)
    setPanel('share')
  }
  const r = lead.requirement
  const tasks = followUps.filter((f) => f.leadId === lead.id && !f.done)
  const history = logs.filter((l) => l.leadId === lead.id)
  // Turned down flats that are no longer among the matches.
  const turnedDown = properties.filter(
    (p) => lead.reactions?.[p.id]?.verdict === 'rejected' && !matches.some((m) => m.property.id === p.id),
  )

  return (
    <Page
      title={lead.name}
      eyebrow={`${r.transaction === 'buy' ? 'Buy' : 'Rent'} · ${r.bhks.join('/')} BHK · up to ${formatInr(r.maxBudget)}`}
      subtitle={[r.localities.join(' · '), r.parking && 'Parking', r.readyToMove && 'Ready'].filter(Boolean).join(' · ')}
      action={<Button variant="outline" className="h-10" onClick={() => setPanel('edit')}>Edit</Button>}
    >
      <StatusBand status={leadStatus(lead, followUps)} className="min-h-11 rounded-2xl text-sm" />
      <ActionRow>
        <ContactButtons phone={lead.phone} />
        {shareable.length > 0 && (
          <Button onClick={() => share(chosen.length ? chosen : shareable)}>
            <Send aria-hidden /> Share {chosen.length || shareable.length} {(chosen.length || shareable.length) === 1 ? 'flat' : 'flats'}
          </Button>
        )}
      </ActionRow>

      {!matches.length && (
        <Empty>
          {lead.paused || lead.archived || lead.stage === 'closed' || lead.stage === 'lost'
            ? 'This lead is not being matched.'
            : 'No suitable properties yet. New listings will appear here.'}
        </Empty>
      )}
      {groups.map(([kind, title]) => {
        const list = matches.filter((m) => m.kind === kind)
        if (!list.length) return null
        return (
          <section key={kind} className="stagger-grid space-y-2">
            <h2 className="font-semibold">{title}</h2>
            {list.map(({ property: p, reasons }) => (
              <Row key={p.id} className={cn('gap-3', selected.includes(p.id) && 'border-primary')}>
                {p.photoIds?.[0] && <Photo id={p.photoIds[0]} alt="" className="h-32 w-full rounded-2xl" />}
                <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="tick shrink-0"
                  aria-label={`Select ${p.name}`}
                  disabled={kind === 'verify'}
                  checked={kind !== 'verify' && selected.includes(p.id)}
                  onChange={(e) => setSelected(e.target.checked ? [...selected, p.id] : selected.filter((x) => x !== p.id))}
                />
                <Link to={`/properties/${p.id}`} className="min-w-0 flex-1 space-y-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-bold">{p.name}</span>
                    <span className="shrink-0 text-lg font-bold">{formatPrice(p)}</span>
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {p.locality} · {p.bhk} BHK{p.carpet ? ` · ${p.carpet} sq. ft.` : ''}
                  </span>
                  <KindBadge kind={kind} />
                  <span className="block text-sm text-muted-foreground">{reasons.join(', ')}</span>
                </Link>
                </div>
                <Reaction lead={lead} property={p} />
                <VisitButton followUps={followUps} leadId={lead.id} propertyId={p.id} onBook={() => setVisitFor(p.id)} />
              </Row>
            ))}
          </section>
        )
      })}
      {chosen.length > 0 && (
        <div className="sticky bottom-20 z-10 md:bottom-4">
          <Button className="h-14 w-full rounded-[22px] text-base font-bold shadow-lg" onClick={() => share(chosen)}>
            Share {chosen.length} on WhatsApp
          </Button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Follow-ups</h2>
        <Button variant="outline" onClick={() => setPanel('followup')}>Schedule</Button>
      </div>
      {tasks.length ? tasks.map((f) => <FollowUpRow key={f.id} f={f} />) : <Empty>Nothing scheduled.</Empty>}

      {turnedDown.length > 0 && <h2 className="font-semibold">Not interested</h2>}
      {turnedDown.map((p) => (
        <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
          <Link to={`/properties/${p.id}`} className="min-w-0 text-muted-foreground">
            {p.name} · {lead.reactions![p.id].reason}
          </Link>
          <Button variant="ghost" aria-label={`Undo for ${p.name}`} onClick={() => setReaction(lead, p)}>Undo</Button>
        </div>
      ))}

      {history.length > 0 && <h2 className="font-semibold">Shared</h2>}
      {history.map((h) => (
        <p key={h.id} className="text-sm text-muted-foreground">
          {formatDue(h.at)} · {h.propertyIds.map((pid) => properties.find((p) => p.id === pid)?.name).join(', ')} ·{' '}
          {h.outcome === 'sent' ? 'sent' : h.outcome === 'not_sent' ? 'not sent' : 'WhatsApp opened, not confirmed'}
        </p>
      ))}

      {/* Rarely needed, so kept out of the way at the end. */}
      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
        <span className="text-sm font-semibold">Stage</span>
        <NativeSelect aria-label="Stage" value={lead.stage} onChange={(e) => touchLead(lead.id, { stage: e.target.value as Stage })}>
          {Object.entries(stageLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
        <Button variant={lead.paused ? 'default' : 'outline'} aria-pressed={lead.paused} onClick={() => {
          touchLead(lead.id, { paused: !lead.paused })
          offerUndo(lead.paused ? 'Matching resumed' : 'Lead paused', () => touchLead(lead.id, { paused: lead.paused }))
        }}>
          {lead.paused ? 'Paused' : 'Pause'}
        </Button>
        <Button variant="ghost" onClick={() => {
          touchLead(lead.id, { archived: !lead.archived })
          offerUndo(lead.archived ? 'Lead restored' : 'Lead archived', () => touchLead(lead.id, { archived: lead.archived }))
        }}>{lead.archived ? 'Restore' : 'Archive'}</Button>
      </div>

      <Panel compact open={!!visitFor} onClose={() => setVisitFor('')} title={`Visit for ${lead.name}`}>
        {properties.filter((p) => p.id === visitFor).map((p) => (
          <VisitPanel key={p.id} lead={lead} property={p} onDone={() => setVisitFor('')} />
        ))}
      </Panel>
      <Panel open={panel === 'edit'} onClose={() => setPanel('')} title="Edit lead">
        <LeadForm lead={lead} onSaved={() => setPanel('')} />
      </Panel>
      <Panel compact open={panel === 'share'} onClose={() => setPanel('')} title={`Message to ${lead.name}`} description="Edit the draft before opening WhatsApp.">
        <SharePanel lead={lead} properties={sharing} onDone={() => { setPanel(''); setSelected([]) }} />
      </Panel>
      <Panel compact open={panel === 'followup'} onClose={() => setPanel('')} title={`Follow up with ${lead.name}`}>
        <FollowUpForm leadId={lead.id} onSaved={() => setPanel('')} />
      </Panel>
    </Page>
  )
}
