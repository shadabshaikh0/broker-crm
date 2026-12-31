import type { CommunicationLog, FollowUp, Lead, Property, Settings } from './types'

export interface Data {
  leads: Lead[]
  properties: Property[]
  followUps: FollowUp[]
  logs: CommunicationLog[]
  settings: Settings
}
export type Cell = string | number
export type Tabs = Record<string, Cell[][]>

/** The column the app reads back. The others are for the broker to read. */
const DATA = 'App data (do not edit)'
export const TAB_NAMES = ['Leads', 'Flats', 'Follow-ups', 'Messages', 'Settings'] as const

function table<T>(header: string[], items: T[], row: (item: T) => (Cell | undefined)[]): Cell[][] {
  return [[...header, DATA], ...items.map((i) => [...row(i).map((v) => v ?? ''), JSON.stringify(i)])]
}

export function toTabs(d: Data): Tabs {
  const leadName = (id: string) => d.leads.find((l) => l.id === id)?.name
  return {
    Leads: table(['Name', 'Mobile', 'Buy or rent', 'BHK', 'Areas', 'Budget', 'Stage', 'Notes'], d.leads, (l) => [
      l.name, l.phone, l.requirement.transaction, l.requirement.bhks.join(', '),
      l.requirement.localities.join(', '), l.requirement.maxBudget, l.stage, l.notes,
    ]),
    Flats: table(['Name', 'Sale or rent', 'Area', 'BHK', 'Price', 'Status', 'Owner', 'Owner mobile'], d.properties, (p) => [
      p.name, p.transaction === 'buy' ? 'sale' : 'rent', p.locality, p.bhk, p.price, p.status, p.ownerName, p.ownerPhone,
    ]),
    'Follow-ups': table(['Lead', 'Type', 'When', 'Note', 'Done'], d.followUps, (f) => [
      leadName(f.leadId), f.type, f.due, f.note, f.done ? 'yes' : 'no',
    ]),
    Messages: table(['Lead', 'When', 'Result'], d.logs, (m) => [leadName(m.leadId), m.at, m.outcome]),
    Settings: table(['Name', 'Business'], [d.settings], (s) => [s.brokerName, s.businessName]),
  }
}

/** Throws rather than silently dropping anything it cannot read. */
function records<T>(tabs: Tabs, name: string): T[] {
  const [header, ...rows] = tabs[name] ?? []
  const at = header?.indexOf(DATA) ?? -1
  if (at < 0) throw new Error(`The "${name}" tab of your Sheet was changed and cannot be read.`)
  return rows.flatMap((row, i) => {
    if (row.every((c) => c === '' || c === undefined)) return []
    try {
      const record = JSON.parse(String(row[at]))
      if (record && typeof record === 'object') return [record as T]
    } catch {
      // reported below
    }
    throw new Error(`Row ${i + 2} of the "${name}" tab was changed and cannot be read.`)
  })
}

export function fromTabs(tabs: Tabs): Data {
  const [settings] = records<Settings>(tabs, 'Settings')
  if (!settings) throw new Error('The "Settings" tab of your Sheet is empty.')
  return {
    leads: records(tabs, 'Leads'),
    properties: records(tabs, 'Flats'),
    followUps: records(tabs, 'Follow-ups'),
    logs: records(tabs, 'Messages'),
    settings,
  }
}
