import { Building2 } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Chips, Empty, Page, Panel } from '@/components/common'
import { BHK_OPTIONS, BudgetRange, chosen, rangeLabel, SearchBar, toggled, useRemembered, type Active, type Quick } from '@/components/Filters'
import { Photo } from '@/components/Photo'
import { PropertyForm, statusLabel } from '@/components/PropertyForm'
import { Grouped, StatusCard } from '@/components/StatusCard'
import { Button } from '@/components/ui/button'
import { useDb } from '@/data/store'
import { formatPrice } from '@/domain/format'
import { matchesForProperty } from '@/domain/matching'
import { findProperties, noPropertyFilter, type PropertyFilter } from '@/domain/search'
import type { Furnishing, PropertyStatus } from '@/domain/types'
import { isUnchecked, propertyGroups, propertyStatus } from '@/domain/status'

export function Properties() {
  const { properties, leads, settings } = useDb()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [f, set] = useRemembered<PropertyFilter>('properties', noPropertyFilter)

  const shown = findProperties(properties, f, isUnchecked)
  const areas = [...new Set([...settings.localities, ...properties.map((p) => p.locality)])]
  const clear = () => set({ ...noPropertyFilter, query: f.query, sort: f.sort })
  const transactionLabel = { buy: 'Sale', rent: 'Rent' }
  const furnishingLabel = { furnished: 'Furnished', semi: 'Semi-furnished', unfurnished: 'Unfurnished' }
  const onlyLabel = { parking: 'Parking', ready: 'Ready to move', photos: 'Has photos', unchecked: 'Not checked in 2 weeks' }
  const active: Active[] = [
    ...(f.transaction ? [{ label: transactionLabel[f.transaction], remove: () => set({ transaction: '', min: '', max: '' }) }] : []),
    ...(f.min || f.max ? [{ label: rangeLabel(f.transaction, f.min, f.max), remove: () => set({ min: '', max: '' }) }] : []),
    ...chosen(f.bhks, (b) => `${b} BHK`, (bhks) => set({ bhks })),
    ...chosen(f.areas, (a) => a, (areas) => set({ areas })),
    ...chosen(f.statuses, (s) => statusLabel[s], (statuses) => set({ statuses })),
    ...chosen(f.furnishing, (x) => furnishingLabel[x], (furnishing) => set({ furnishing })),
    ...chosen(f.only, (o) => onlyLabel[o], (only) => set({ only })),
  ]

  const flip = (transaction: 'buy' | 'rent') =>
    set({ transaction: f.transaction === transaction ? '' : transaction, min: '', max: '' })
  const quick: Quick[] = [
    ...(['buy', 'rent'] as const).map((t) => ({ label: transactionLabel[t], on: f.transaction === t, toggle: () => flip(t) })),
    ...[1, 2, 3].map((b) => ({ label: `${b} BHK`, on: f.bhks.includes(b), toggle: () => set({ bhks: toggled(f.bhks, b) }) })),
    ...areas.map((a) => ({ label: a, on: f.areas.includes(a), toggle: () => set({ areas: toggled(f.areas, a) }) })),
  ]

  return (
    <Page title="Properties" subtitle={`${shown.length} shown`} action={<Button className="h-10 max-md:hidden" onClick={() => setParams({ add: '1' })}>Add property</Button>}>
      <SearchBar label="Search properties" placeholder="Society, area, owner or note" query={f.query} onQuery={(query) => set({ query })}
        sort={f.sort} onSort={(sort) => set({ sort })} priceLabel="Price" quick={quick} active={active} onClear={clear} found={shown.length}>
        <Chips single label="For" value={[f.transaction]} options={[['', 'Any'], ['buy', 'Sale'], ['rent', 'Rent']]}
          onChange={([transaction]) => set({ transaction, min: '', max: '' })} />
        <BudgetRange transaction={f.transaction} min={f.min} max={f.max} onChange={set} />
        <Chips label="BHK" value={f.bhks} options={BHK_OPTIONS} onChange={(bhks) => set({ bhks })} />
        <Chips label="Area" value={f.areas} options={areas.map((a) => [a, a] as const)} onChange={(areas) => set({ areas })} />
        <Chips label="Status" value={f.statuses} options={Object.entries(statusLabel) as [PropertyStatus, string][]} onChange={(statuses) => set({ statuses })} />
        <Chips label="Furnishing" value={f.furnishing} options={Object.entries(furnishingLabel) as [Furnishing, string][]} onChange={(furnishing) => set({ furnishing })} />
        <Chips label="Show only" value={f.only} options={Object.entries(onlyLabel) as [PropertyFilter['only'][number], string][]}
          onChange={(only) => set({ only })} />
      </SearchBar>
      {!shown.length && <Empty>{active.length || f.query ? 'No properties match. Try removing a filter.' : 'No properties here.'}</Empty>}
      <Grouped groups={propertyGroups} items={shown} groupOf={(p) => propertyStatus(p).group}>
        {(p) => {
          const count = matchesForProperty(p, leads, settings).length
          return (
            <Link key={p.id} to={`/properties/${p.id}`} className="press block">
              <StatusCard status={propertyStatus(p)}>
                {p.photoIds?.[0]
                  ? <Photo id={p.photoIds[0]} alt="" className="size-20 shrink-0 rounded-2xl" />
                  : <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-muted text-muted-foreground"><Building2 className="size-6" aria-hidden /></span>}
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-base font-bold">{p.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{p.bhk} BHK · {p.locality}</p>
                  <p className="mt-1 text-lg font-bold">{formatPrice(p)}</p>
                  <p className="text-[13px] text-muted-foreground">
                    For {p.transaction === 'buy' ? 'sale' : 'rent'}
                    {p.status === 'available' && <> · <span className="font-bold text-primary">{count} matching {count === 1 ? 'customer' : 'customers'}</span></>}
                  </p>
                </div>
              </StatusCard>
            </Link>
          )
        }}
      </Grouped>
      <Panel open={params.has('add')} onClose={() => setParams({})} title="Add property">
        <PropertyForm onSaved={(id) => navigate(`/properties/${id}`, { replace: true })} />
      </Panel>
    </Page>
  )
}
