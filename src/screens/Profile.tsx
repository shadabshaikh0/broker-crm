import { ChevronRight, Settings as SettingsIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Field, Page, Row } from '@/components/common'
import { Section } from '@/components/Section'
import { VideoLink } from '@/components/VideoLink'
import { DisconnectGoogle, SyncPanel } from '@/components/SyncPanel'
import { Input } from '@/components/ui/input'
import { useSync } from '@/data/google/sync'
import { saveSettings, useDb } from '@/data/store'
import { signature } from '@/domain/whatsapp'

export function Profile() {
  const { settings } = useDb()
  const { enabled } = useSync()
  const sign = signature(settings)

  return (
    <Page title="Profile">
      <Link to="/settings" className="press block md:hidden">
        <Row className="flex-row items-center gap-3">
          <SettingsIcon className="size-5 text-primary" aria-hidden />
          <span className="flex-1 font-bold">Settings, areas and backup</span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Row>
      </Link>
      <div className="stagger-grid grid items-start gap-3 lg:grid-cols-2">
        {enabled && (
          <Section title="Account" hint="Keep your leads, flats and photos in your own Google Drive.">
            <SyncPanel />
          </Section>
        )}

        <Section title="Your details" hint="Added to the end of your WhatsApp messages.">
          <Field label="Your name">
            <Input autoCapitalize="words" value={settings.brokerName} onChange={(e) => saveSettings({ ...settings, brokerName: e.target.value })} />
          </Field>
          <Field label="Business name">
            <Input autoCapitalize="words" value={settings.businessName} onChange={(e) => saveSettings({ ...settings, businessName: e.target.value })} />
          </Field>
          <Field label="Your mobile">
            <Input type="tel" value={settings.brokerPhone} onChange={(e) => saveSettings({ ...settings, brokerPhone: e.target.value })} />
          </Field>
          {sign && (
            <p className="whitespace-pre-line rounded-2xl bg-secondary p-3 text-sm">{sign}</p>
          )}
        </Section>

      </div>
      <VideoLink className="mt-3" />
      <DisconnectGoogle />
      <p className="mt-4 text-center">
        <a href="/privacy.html" className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline">Privacy policy</a>
      </p>
    </Page>
  )
}
