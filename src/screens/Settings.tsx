import { Download, Upload } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Chips, Field, Page, Row } from '@/components/common'
import { SyncPanel } from '@/components/SyncPanel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { exportLeads, exportProperties, readBackup, saveBackup } from '@/data/backup'
import { useSync } from '@/data/google/sync'
import { clearPhotos } from '@/data/photos'
import { replaceData, resetDemo, saveSettings, startEmpty, useDb } from '@/data/store'
import { signature } from '@/domain/whatsapp'

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <Row className="gap-3">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="text-[13px] text-muted-foreground">{hint}</p>
      </div>
      {children}
    </Row>
  )
}

export function Settings() {
  const db = useDb()
  const { settings, leads, properties } = db
  const [area, setArea] = useState('')
  const [areaNote, setAreaNote] = useState('')
  const [dataNote, setDataNote] = useState('')
  const sign = signature(settings)
  const { email, enabled } = useSync()
  const linked = !!email

  function addArea(e: FormEvent) {
    e.preventDefault()
    const name = area.trim().replace(/\s+/g, ' ')
    if (!name) return
    if (settings.localities.some((l) => l.toLowerCase() === name.toLowerCase())) return setAreaNote(`${name} is already there.`)
    saveSettings({ ...settings, localities: [...settings.localities, name] })
    setArea('')
    setAreaNote('')
  }

  function removeArea(name: string) {
    const used =
      leads.filter((l) => l.requirement.localities.includes(name)).length +
      properties.filter((p) => p.locality === name).length
    if (used) return setAreaNote(`${name} is used by ${used} saved ${used === 1 ? 'entry' : 'entries'}, so it stays.`)
    saveSettings({ ...settings, localities: settings.localities.filter((l) => l !== name) })
    setAreaNote('')
  }

  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !confirm('Replace everything here with the backup?')) return
    try {
      replaceData(await readBackup(file))
      setDataNote('Backup restored.')
    } catch {
      setDataNote('That file is not a backup from this app.')
    }
  }

  return (
    <Page title="Settings">
      <div className="stagger-grid grid items-start gap-3 lg:grid-cols-2">
        {enabled && (
          <Section title="Google Sheet" hint="Keep your leads and flats in your own Google Drive. Photos stay on this device.">
            <SyncPanel />
          </Section>
        )}

        <Section title="Your details" hint="Added to the end of your WhatsApp messages.">
          <Field label="Your name">
            <Input value={settings.brokerName} onChange={(e) => saveSettings({ ...settings, brokerName: e.target.value })} />
          </Field>
          <Field label="Business name">
            <Input value={settings.businessName} onChange={(e) => saveSettings({ ...settings, businessName: e.target.value })} />
          </Field>
          <Field label="Your mobile">
            <Input type="tel" value={settings.brokerPhone} onChange={(e) => saveSettings({ ...settings, brokerPhone: e.target.value })} />
          </Field>
          {sign && (
            <p className="whitespace-pre-line rounded-2xl bg-secondary p-3 text-sm">{sign}</p>
          )}
        </Section>

        <Section title="Your areas" hint="The places you deal in. Tap one to remove it.">
          <div className="flex flex-wrap gap-2">
            {settings.localities.map((l) => (
              <button key={l} type="button" aria-label={`Remove ${l}`} onClick={() => removeArea(l)}
                className="press min-h-11 rounded-full border bg-card px-4 text-sm font-semibold">
                {l} <span aria-hidden className="text-muted-foreground">×</span>
              </button>
            ))}
          </div>
          <form onSubmit={addArea} className="flex gap-2">
            <Input aria-label="New area" placeholder="For example, Wanowrie" value={area} onChange={(e) => setArea(e.target.value)} />
            <Button type="submit" className="h-11 px-5 font-bold">Add</Button>
          </form>
          {areaNote && <p role="status" className="text-sm font-semibold">{areaNote}</p>}
        </Section>

        <Section title="Over-budget flats" hint="Show a flat that costs a little more than the customer's budget?">
          <Chips single label="How much more is okay" value={[settings.toleranceEnabled ? settings.tolerancePercent : 0]}
            options={[[0, 'None'], [5, '5%'], [10, '10%'], [15, '15%']]}
            onChange={([n]) => saveSettings({ ...settings, toleranceEnabled: n > 0, tolerancePercent: n || settings.tolerancePercent })} />
        </Section>

        <Section title="Your data" hint={linked ? 'A copy is kept on this device. Photos are only here, so save a backup often.' : 'Everything is stored only on this device. Save a backup often.'}>
          <div className="grid grid-cols-2 gap-2 *:h-11 *:font-bold">
            <Button variant="outline" onClick={() => exportLeads(db)}><Download aria-hidden /> Leads list</Button>
            <Button variant="outline" onClick={() => exportProperties(db)}><Download aria-hidden /> Flats list</Button>
          </div>
          <p className="text-[13px] text-muted-foreground">Lists open in Excel or Google Sheets.</p>
          <Button className="h-11 w-full font-bold"
            onClick={() => saveBackup(db).then(() => setDataNote('Backup downloaded.'), () => setDataNote('Could not make the backup.'))}>
            <Download aria-hidden /> Save backup
          </Button>
          <label className="press flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border bg-card text-sm font-bold focus-within:border-primary">
            <Upload className="size-4" aria-hidden /> Restore backup
            <input type="file" accept="application/json,.json" className="sr-only" onChange={restore} />
          </label>
          {dataNote && <p role="status" className="text-sm font-semibold">{dataNote}</p>}
          <div className="grid grid-cols-2 gap-2 border-t pt-3 *:h-11">
            <Button variant="destructive" onClick={() => {
              if (!confirm(`Delete all leads, flats, follow-ups and photos on this device${linked ? ' and in your Google Sheet' : ''}? This cannot be undone.`)) return
              startEmpty()
              void clearPhotos().catch(() => {})
              setDataNote('All cleared. Add your first lead or flat.')
            }}>Delete all</Button>
            <Button variant="ghost" disabled={linked} onClick={() => {
              if (!confirm('Replace everything with the sample data?')) return
              resetDemo()
              void clearPhotos().catch(() => {})
              setDataNote('Sample data is back.')
            }}>Sample data</Button>
          </div>
        </Section>
      </div>
    </Page>
  )
}
