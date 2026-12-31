import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Chips, Empty, Page, Panel, stageLabel } from '@/components/common'
import { BHK_OPTIONS, BudgetRange, chosen, rangeLabel, SearchBar, toggled, useRemembered, type Active, type Quick } from '@/components/Filters'
import { LeadForm } from '@/components/LeadForm'
import { Grouped, StatusCard } from '@/components/StatusCard'
import { Button } from '@/components/ui/button'
import { useDb } from '@/data/store'
import { formatInr } from '@/domain/format'
import { matchesForLead } from '@/domain/matching'
import { findLeads, noLeadFilter, type LeadFilter } from '@/domain/search'
import { leadGroups, leadStatus } from '@/domain/status'
import type { Stage } from '@/domain/types'

export function Leads() {
  const { leads, properties, settings } = useDb()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { followUps } = useDb()
  const [f, set] = useRemembered<LeadFilter>('leads', noLeadFilter)

  const shown = findLeads(leads, f, {
    hasMatches: (l) => matchesForLead(l, properties, settings).length > 0,
    hasFollowUp: (l) => followUps.some((x) => x.leadId === l.id && !x.done),
  })
  const areas = [...new Set([...settings.localities, ...leads.flatMap((l) => l.requirement.localities)])]
  const clear = () => set({ ...noLeadFilter, query: f.query, sort: f.sort })
  const transactionLabel = { buy: 'Buy', rent: 'Rent' }
  const onlyLabel = { matches: 'Has matching flats', no_followup: 'No follow-up planned', paused: 'Paused' }
  const active: Active[] = [
    ...(f.transaction ? [{ label: transactionLabel[f.transaction], remove: () => set({ transaction: '', min: '', max: '' }) }] : []),
    ...(f.min || f.max ? [{ label: rangeLabel(f.transaction, f.min, f.max), remove: () => set({ min: '', max: '' }) }] : []),
    ...chosen(f.bhks, (b) => `${b} BHK`, (bhks) => set({ bhks })),
    ...chosen(f.areas, (a) => a, (areas) => set({ areas })),
    ...chosen(f.stages, (s) => stageLabel[s], (stages) => set({ stages })),
    ...chosen(f.only, (o) => onlyLabel[o], (only) => set({ only })),
    ...(f.archived ? [{ label: 'Archived', remove: () => set({ archived: false }) }] : []),
  ]

  const flip = (transaction: 'buy' | 'rent') =>
    set({ transaction: f.transaction === transaction ? '' : transaction, min: '', max: '' })
  const quick: Quick[] = [
    ...(['buy', 'rent'] as const).map((t) => ({ label: transactionLabel[t], on: f.transaction === t, toggle: () => flip(t) })),
    ...[1, 2, 3].map((b) => ({ label: `${b} BHK`, on: f.bhks.includes(b), toggle: () => set({ bhks: toggled(f.bhks, b) }) })),
    ...areas.map((a) => ({ label: a, on: f.areas.includes(a), toggle: () => set({ areas: toggled(f.areas, a) }) })),
  ]

  return (
    <Page title="Leads" subtitle={`${shown.length} shown`} action={<Button className="h-10 max-md:hidden" onClick={() => setParams({ add: '1' })}>Add lead</Button>}>
      <SearchBar label="Search leads" placeholder="Name, number, area or note" query={f.query} onQuery={(query) => set({ query })}
        sort={f.sort} onSort={(sort) => set({ sort })} priceLabel="Budget" quick={quick} active={active} onClear={clear} found={shown.length}>
        <Chips single label="Looking to" value={[f.transaction]} options={[['', 'Any'], ['buy', 'Buy'], ['rent', 'Rent']]}
          onChange={([transaction]) => set({ transaction, min: '', max: '' })} />
        <BudgetRange transaction={f.transaction} min={f.min} max={f.max} onChange={set} />
        <Chips label="BHK" value={f.bhks} options={BHK_OPTIONS} onChange={(bhks) => set({ bhks })} />
        <Chips label="Area" value={f.areas} options={areas.map((a) => [a, a] as const)} onChange={(areas) => set({ areas })} />
        <Chips label="Stage" value={f.stages} options={Object.entries(stageLabel) as [Stage, string][]} onChange={(stages) => set({ stages })} />
        <Chips label="Show only" value={f.only} options={Object.entries(onlyLabel) as [LeadFilter['only'][number], string][]}
          onChange={(only) => set({ only })} />
        <Chips label="Archived leads" value={f.archived ? ['yes'] : []} options={[['yes', 'Show archived']]}
          onChange={(v) => set({ archived: v.length > 0 })} />
      </SearchBar>
      {!shown.length && <Empty>{active.length || f.query ? 'No leads match. Try removing a filter.' : 'No leads here.'}</Empty>}
      <Grouped groups={leadGroups} items={shown} groupOf={(l) => leadStatus(l, followUps).group} className="lg:grid-cols-2">
        {(l) => {
          const r = l.requirement
          const count = matchesForLead(l, properties, settings).length
          return (
            <Link key={l.id} to={`/leads/${l.id}`} className="press block">
              <StatusCard status={leadStatus(l, followUps)}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold">{l.name}</p>
                  <p className="text-sm">
                    {r.transaction === 'buy' ? 'Buy' : 'Rent'} {r.bhks.join('/')} BHK · up to {formatInr(r.maxBudget)}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{r.localities.join(', ')}</p>
                  <p className="mt-2 text-[13px] text-muted-foreground">
                    Stage: {stageLabel[l.stage]} · <span className="font-bold text-primary">{count} matching {count === 1 ? 'flat' : 'flats'}</span>
                  </p>
                </div>
              </StatusCard>
            </Link>
          )
        }}
      </Grouped>
      <Panel open={params.has('add')} onClose={() => setParams({})} title="Add lead">
        <LeadForm onSaved={(id) => navigate(`/leads/${id}`, { replace: true })} />
      </Panel>
    </Page>
  )
}
