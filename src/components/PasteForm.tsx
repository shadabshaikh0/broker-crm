import { ChevronDown, MessageCircle } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{number}</span>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="pt-0.5 text-sm font-bold">{title}</p>
        {children}
      </div>
    </li>
  )
}

/** Let the customer or owner answer on WhatsApp, then fill the fields below from the reply. */
export function PasteForm(props: {
  who: 'customer' | 'owner'
  blank: string
  /** Fills the fields, and says what is left to do. */
  onFill: (reply: string) => string
}) {
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState('')
  const [note, setNote] = useState('')
  const [copied, setCopied] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(props.blank)
      setCopied('Questions copied.')
    } catch {
      setCopied('Could not copy. Use Send on WhatsApp instead.')
    }
  }

  const fill = (text: string) => setNote(props.onFill(text))

  return (
    <div className="rounded-[22px] bg-secondary">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="press flex w-full items-center gap-3 p-4 text-left">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-card text-primary"><MessageCircle className="size-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold">Let the {props.who} fill it</span>
          <span className="block text-[13px] text-muted-foreground">Send questions on WhatsApp, paste the answers here</span>
        </span>
        <ChevronDown className={cn('size-5 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <ol className="space-y-5 px-4 pb-4">
          <Step number={1} title={`Send these questions to the ${props.who}`}>
            {/* Exactly what they will receive, so nothing about it is a surprise. */}
            <p aria-label="The message they get" className="rounded-2xl rounded-tl-sm bg-card p-3 text-[13px] whitespace-pre-line">
              {props.blank.replace(/\*/g, '').replace(/: $/gm, ': ___')}
            </p>
            <Button asChild className="h-11 w-full font-bold">
              {/* No number: WhatsApp asks whom to send it to. */}
              <a href={`https://wa.me/?text=${encodeURIComponent(props.blank)}`} target="_blank" rel="noreferrer">
                <MessageCircle aria-hidden /> Send on WhatsApp
              </a>
            </Button>
            <Button type="button" variant="ghost" className="h-11 w-full" onClick={copy}>Or copy the questions</Button>
            {copied && <p role="status" className="text-[13px] font-semibold">{copied}</p>}
          </Step>
          <Step number={2} title="Copy their reply">
            <p className="text-[13px] text-muted-foreground">
              When they answer, press and hold their message in WhatsApp, then tap Copy.
            </p>
          </Step>
          <Step number={3} title="Paste it here">
            <Textarea aria-label="Their reply" className="min-h-24 bg-card" value={reply} placeholder="Press and hold here, then tap Paste"
              onChange={(e) => setReply(e.target.value)}
              // Fills straight away, so there is no further button to find.
              onPaste={(e) => {
                const text = e.clipboardData.getData('text')
                if (!reply.trim() && text.trim()) fill(text)
              }} />
            <Button type="button" variant="outline" className="h-11 w-full font-bold" disabled={!reply.trim()} onClick={() => fill(reply)}>
              Fill the form
            </Button>
            {note && <p role="status" className="text-sm font-semibold">{note}</p>}
          </Step>
        </ol>
      )}
      <p className="border-t border-card px-4 py-2 text-center text-[13px] text-muted-foreground">Or type the details yourself below</p>
    </div>
  )
}
