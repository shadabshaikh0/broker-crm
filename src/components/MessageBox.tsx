import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { whatsappUrl } from '@/domain/whatsapp'

/** Editable draft with Open WhatsApp and Copy. */
export function MessageBox(props: {
  /** Left out when the broker picks the chat in WhatsApp. */
  phone?: string
  initial: string
  onOpened?: () => void
  openLabel?: string
  /** Extra ways to send the message as it currently reads. */
  extra?: (message: string) => ReactNode
  children?: ReactNode
}) {
  const [message, setMessage] = useState(props.initial)
  const [copied, setCopied] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      setCopied('Copied.')
    } catch {
      setCopied('Could not copy. Select the text and copy it.')
    }
  }

  return (
    <div className="space-y-3">
      <Textarea aria-label="Message" className="min-h-48" value={message} onChange={(e) => setMessage(e.target.value)} />
      {props.children}
      <Button className="h-11 w-full" disabled={!message.trim()}
        onClick={() => {
          window.open(whatsappUrl(props.phone, message), '_blank', 'noopener,noreferrer')
          props.onOpened?.()
        }}>
        {props.openLabel ?? 'Open WhatsApp'}
      </Button>
      {props.extra?.(message)}
      <Button variant="outline" className="h-11 w-full" onClick={copy}>Copy message</Button>
      <p role="status" className="text-sm text-muted-foreground">{copied}</p>
    </div>
  )
}
