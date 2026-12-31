import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Empty, Page, Panel, Row, stageLabel } from '@/components/common'
import { LeadForm } from '@/components/LeadForm'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useDb } from '@/data/store'
import { formatInr } from '@/domain/format'
import { matchesForLead } from '@/domain/matching'

export function Leads() {
  const { leads, properties, settings } = useDb()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [stage, setStage] = useState('')
  const [transaction, setTransaction] = useState('')
  const [archived, setArchived] = useState(false)

  const q = query.trim().toLowerCase()
  const shown = leads.filter(
    (l) =>
      l.archived === archived &&
      (!q || l.name.toLowerCase().includes(q) || l.phone.includes(q)) &&
      (!stage || l.stage === stage) &&
      (!transaction || l.requirement.transaction === transaction),
  )

  return (
    <Page title="Leads" subtitle={`${shown.length} shown`} action={<Button className="h-10 max-md:hidden" onClick={() => setParams({ add: '1' })}>Add lead</Button>}>
      <Input aria-label="Search leads" placeholder="Search name or number" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <NativeSelect aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">All stages</option>
          {Object.entries(stageLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Buy or rent" value={transaction} onChange={(e) => setTransaction(e.target.value)}>
          <option value="">Buy and rent</option>
          <option value="buy">Buy</option>
          <option value="rent">Rent</option>
        </NativeSelect>
        <Button variant={archived ? 'default' : 'outline'} aria-pressed={archived} onClick={() => setArchived(!archived)}>Archived</Button>
      </div>
      {!shown.length && <Empty>No leads here.</Empty>}
      <div className="stagger-grid grid gap-3 lg:grid-cols-2">
        {shown.map((l) => {
          const r = l.requirement
          const count = matchesForLead(l, properties, settings).length
          return (
            <Link key={l.id} to={`/leads/${l.id}`}>
              <Row>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold">{l.name}</span>
                  <Badge variant="outline">{l.paused ? 'Paused' : stageLabel[l.stage]}</Badge>
                </div>
                <span className="text-sm text-muted-foreground">
                  {r.transaction === 'buy' ? 'Buy' : 'Rent'} {r.bhks.join('/')} BHK · up to {formatInr(r.maxBudget)} · {r.localities.join(', ')}
                </span>
                <span className="text-sm">{count} {count === 1 ? 'match' : 'matches'}</span>
              </Row>
            </Link>
          )
        })}
      </div>
      <Panel open={params.has('add')} onClose={() => setParams({})} title="Add lead">
        <LeadForm onSaved={(id) => navigate(`/leads/${id}`, { replace: true })} />
      </Panel>
    </Page>
  )
}
