import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { confirmShare, logShare, useDb } from '@/data/store'
import type { Lead, Property } from '@/domain/types'
import { draftMessage, signature } from '@/domain/whatsapp'
import { FollowUpForm } from './FollowUpForm'
import { MessageBox } from './MessageBox'
import { PhotoShare } from './PhotoShare'

export function SharePanel({ lead, properties, onDone }: { lead: Lead; properties: Property[]; onDone: () => void }) {
  const { settings } = useDb()
  const [logId, setLogId] = useState('')
  const [sent, setSent] = useState(false)

  // One record per sharing session, whether text, pictures or both were sent.
  const opened = () => {
    if (!logId) setLogId(logShare(lead.id, properties.map((p) => p.id)))
  }

  if (sent)
    return (
      <div className="space-y-4">
        <p className="text-sm">When should you speak to {lead.name} next?</p>
        <FollowUpForm leadId={lead.id} onSaved={onDone} />
        <Button variant="ghost" className="w-full" onClick={onDone}>Skip</Button>
      </div>
    )

  return (
    <MessageBox
      phone={lead.phone}
      initial={draftMessage(lead.name, properties, signature(settings))}
      onOpened={opened}
      openLabel="Send message"
      extra={(message) => <PhotoShare properties={properties} signature={signature(settings)} message={message} onShared={opened} />}
    >
      {logId && (
        <div className="space-y-2 rounded-lg border bg-muted p-3">
          <p className="text-sm font-medium">Did you press Send in WhatsApp?</p>
          <div className="flex gap-2">
            <Button className="h-10 flex-1" onClick={() => { confirmShare(logId, true); setSent(true) }}>Yes, sent</Button>
            <Button variant="outline" className="h-10 flex-1" onClick={() => { confirmShare(logId, false); setLogId('') }}>Not sent</Button>
          </div>
        </div>
      )}
    </MessageBox>
  )
}
