import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Empty, Page, Panel, Row } from '@/components/common'
import { Photo } from '@/components/Photo'
import { PropertyForm, statusLabel } from '@/components/PropertyForm'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useDb } from '@/data/store'
import { formatPrice } from '@/domain/format'

export function Properties() {
  const { properties, settings } = useDb()
  const areas = settings.localities
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [transaction, setTransaction] = useState('')
  const [locality, setLocality] = useState('')

  const q = query.trim().toLowerCase()
  const shown = properties.filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q)) &&
      (!status || p.status === status) &&
      (!transaction || p.transaction === transaction) &&
      (!locality || p.locality === locality),
  )

  return (
    <Page title="Properties" subtitle={`${shown.length} shown`} action={<Button className="h-10 max-md:hidden" onClick={() => setParams({ add: '1' })}>Add property</Button>}>
      <Input aria-label="Search properties" placeholder="Search society or label" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <NativeSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any status</option>
          {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Sale or rent" value={transaction} onChange={(e) => setTransaction(e.target.value)}>
          <option value="">Sale and rent</option>
          <option value="buy">Sale</option>
          <option value="rent">Rent</option>
        </NativeSelect>
        <NativeSelect aria-label="Locality" value={locality} onChange={(e) => setLocality(e.target.value)}>
          <option value="">All localities</option>
          {areas.map((l) => <option key={l}>{l}</option>)}
        </NativeSelect>
      </div>
      {!shown.length && <Empty>No properties here.</Empty>}
      <div className="stagger-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((p) => (
          <Link key={p.id} to={`/properties/${p.id}`}>
            <Row>
              {p.photoIds?.[0] && <Photo id={p.photoIds[0]} alt="" className="mb-2 h-36 w-full rounded-2xl" />}
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold">{p.name}</span>
                <Badge variant="outline">{statusLabel[p.status]}</Badge>
              </div>
              <span className="text-sm text-muted-foreground">{p.locality} · {p.bhk} BHK · {p.transaction === 'buy' ? 'Sale' : 'Rent'}</span>
              <span className="text-lg font-bold">{formatPrice(p)}</span>
            </Row>
          </Link>
        ))}
      </div>
      <Panel open={params.has('add')} onClose={() => setParams({})} title="Add property">
        <PropertyForm onSaved={(id) => navigate(`/properties/${id}`, { replace: true })} />
      </Panel>
    </Page>
  )
}
