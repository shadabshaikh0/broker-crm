import { GettingStarted } from '@/components/GettingStarted'
import { InstallCard } from '@/components/InstallCard'
import { Building2, CalendarCheck, House, Phone, Send, TrendingDown, UserPlus, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Page, Row } from '@/components/common'
import { Button } from '@/components/ui/button'
import { offerUndo } from '@/components/Undo'
import { saveFollowUp, touchProperty, useDb } from '@/data/store'
import { newMatches, recentDrop, toTell } from '@/domain/matching'
import { formatPrice } from '@/domain/format'
import { isUnchecked } from '@/domain/status'
import { dayDiff, formatDue } from '@/lib/dates'
import { cn } from '@/lib/utils'

/** One thing to do: what, why, and the button that does it. */
function Task(props: { icon: LucideIcon; to: string; title: string; detail: string; urgent?: boolean; children: ReactNode }) {
  const Icon = props.icon
  return (
    <Row className="gap-3">
      <Link to={props.to} className="press flex items-start gap-3">
        <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-full',
          props.urgent ? 'bg-destructive/10 text-destructive' : 'bg-secondary text-primary')}>
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block text-base font-bold">{props.title}</span>
          <span className={cn('block text-sm', props.urgent ? 'text-destructive' : 'text-muted-foreground')}>{props.detail}</span>
        </span>
      </Link>
      <div className="flex gap-2 *:h-11 *:flex-1 *:font-bold">{props.children}</div>
    </Row>
  )
}

function AddButton({ to, icon: Icon, title }: { to: string; icon: LucideIcon; title: string }) {
  return (
    <Button asChild variant="outline" className="h-12 min-w-0 flex-1 rounded-2xl bg-card font-bold">
      <Link to={to}><Icon aria-hidden /> {title}</Link>
    </Button>
  )
}

export function Home() {
  const { leads, properties, followUps, logs, settings } = useDb()

  const calls = followUps
    .filter((f) => !f.done && dayDiff(f.due) <= 0)
    .sort((a, b) => a.due.localeCompare(b.due))
    .flatMap((f) => {
      const lead = leads.find((l) => l.id === f.leadId)
      return lead ? [{ f, lead }] : []
    })
  const toSend = leads
    .map((lead) => ({
      lead,
      // A price cut has its own task, so it is not listed twice.
      matches: newMatches(lead, properties, settings).filter((m) => {
        const drop = recentDrop(m.property)
        return !drop || m.kind === 'verify' || lead.createdAt > drop.at
      }),
    }))
    .filter((x) => x.matches.length)
  const toCheck = properties.filter(isUnchecked)
  const cuts = properties
    .map((p) => ({ p, tell: toTell(p, leads, logs, settings) }))
    .filter((x) => x.tell.length)
  const count = calls.length + toSend.length + toCheck.length + cuts.length

  return (
    <Page title="Today" subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}>
      <div className="flex gap-2">
        <AddButton to="/leads?add=1" icon={UserPlus} title="Add lead" />
        <AddButton to="/properties?add=1" icon={Building2} title="Add property" />
      </div>

      {!count && <GettingStarted />}

      <h2 className="text-lg font-bold">{count ? `To do (${count})` : 'To do'}</h2>
      {!count && (
        <Row className="items-center py-8 text-center">
          <span className="text-base font-bold">All done for today</span>
          <span className="text-sm text-muted-foreground">Calls, visits and new matches will show up here.</span>
        </Row>
      )}
      <div className="stagger-grid grid gap-3 lg:grid-cols-2">
        {calls.map(({ f, lead }) => {
          const late = new Date(f.due) < new Date()
          const visit = f.type === 'visit'
          return (
            <Task key={f.id} to={`/leads/${lead.id}`} urgent={late} icon={visit ? CalendarCheck : Phone}
              title={visit ? `Site visit with ${lead.name}` : `Call ${lead.name}`}
              detail={[`${late ? 'Late: ' : ''}${formatDue(f.due)}`, properties.find((p) => p.id === f.propertyId)?.name, f.note].filter(Boolean).join(' · ')}>
              <Button asChild><a href={`tel:+${lead.phone}`}>Call</a></Button>
              <Button variant="outline" onClick={() => {
                saveFollowUp({ ...f, done: true })
                offerUndo(`Done: ${visit ? 'visit with' : 'call'} ${lead.name}`, () => saveFollowUp(f))
              }}>Mark done</Button>
            </Task>
          )
        })}
        {toSend.map(({ lead, matches }) => (
          <Task key={lead.id} to={`/leads/${lead.id}`} icon={Send}
            title={`New ${matches.length === 1 ? 'flat' : 'flats'} for ${lead.name}`}
            detail={matches.map((m) => m.property.name).join(', ')}>
            <Button asChild><Link to={`/leads/${lead.id}`}>See and send</Link></Button>
          </Task>
        ))}
        {cuts.map(({ p, tell }) => (
          <Task key={p.id} to={`/properties/${p.id}`} icon={TrendingDown}
            title={`Price dropped: ${p.name}`}
            detail={`${formatPrice({ ...p, price: p.priceDrop!.from })} to ${formatPrice(p)}. Tell ${tell.map((m) => m.lead.name).join(', ')}.`}>
            <Button asChild><Link to={`/properties/${p.id}`}>Tell them</Link></Button>
            <Button variant="outline" onClick={() => {
              touchProperty(p.id, { priceDrop: { ...p.priceDrop!, done: true } })
              offerUndo(`Skipped: ${p.name}`, () => touchProperty(p.id, { priceDrop: p.priceDrop }))
            }}>Skip</Button>
          </Task>
        ))}
        {toCheck.map((p) => (
          <Task key={p.id} to={`/properties/${p.id}`} icon={House}
            title={`Is ${p.name} still available?`} detail="Ask the owner. Not checked for over 2 weeks.">
            <Button onClick={() => {
              touchProperty(p.id, { verifiedAt: new Date().toISOString() })
              offerUndo(`${p.name} marked available`, () => touchProperty(p.id, { verifiedAt: p.verifiedAt }))
            }}>Yes, available</Button>
            <Button asChild variant="outline"><Link to={`/properties/${p.id}?edit=1`}>No, update</Link></Button>
          </Task>
        ))}
      </div>

      {!!count && <GettingStarted />}
      <InstallCard />
    </Page>
  )
}
