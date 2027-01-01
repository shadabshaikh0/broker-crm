import { MessageCircle, Phone } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { normalizePhone } from '@/domain/whatsapp'

/** The things a broker does most, as equal large buttons in one row. */
export function ActionRow({ children }: { children: ReactNode }) {
  return <div className="grid auto-cols-fr grid-flow-col gap-2 *:h-auto *:min-h-16 *:min-w-0 *:px-1 *:text-center *:leading-tight *:whitespace-normal *:flex-col *:gap-1 *:rounded-2xl *:text-[13px] *:font-bold">{children}</div>
}

/** Call and WhatsApp buttons for a number. Nothing for a number that cannot be dialled. */
export function ContactButtons({ phone, who }: { phone: string | undefined; who?: string }) {
  const digits = phone ? normalizePhone(phone) : null
  if (!digits) return null
  return (
    <>
      <Button asChild variant="outline"><a href={`tel:+${digits}`}><Phone aria-hidden /> Call{who ? ` ${who}` : ''}</a></Button>
      <Button asChild variant="outline">
        <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> WhatsApp{who ? ` ${who}` : ''}</a>
      </Button>
    </>
  )
}
