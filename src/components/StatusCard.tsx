import { CalendarClock, CircleAlert, CircleCheck, CircleMinus, CircleDot, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Row } from '@/components/common'
import type { Status, Tone } from '@/domain/status'
import { cn } from '@/lib/utils'

const tones: Record<Tone, [string, LucideIcon]> = {
  red: ['bg-[#fde3e1] text-[#97201a]', CircleAlert],
  amber: ['bg-[#fdefcf] text-[#7a4f00]', CircleDot],
  green: ['bg-[#ddf3e7] text-[#14603f]', CircleCheck],
  blue: ['bg-[#dcebf7] text-[#1d4e73]', CalendarClock],
  grey: ['bg-muted text-muted-foreground', CircleMinus],
}

/** The status in words and colour. */
export function StatusBand({ status, className }: { status: Status<string>; className?: string }) {
  const [colour, Icon] = tones[status.tone]
  return (
    <div className={cn('flex min-h-9 flex-wrap items-center gap-x-2 px-4 py-1.5 text-[13px]', colour, className)}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="font-bold whitespace-nowrap">{status.label}</span>
      {status.detail && <span className="ml-auto">{status.detail}</span>}
    </div>
  )
}

/** Every list entry starts with its status. */
export function StatusCard({ status, children }: { status: Status<string>; children: ReactNode }) {
  return (
    <Row className="h-full gap-0 overflow-hidden p-0">
      <StatusBand status={status} />
      <div className="flex gap-3 p-4">{children}</div>
    </Row>
  )
}

/** A list split into titled parts, so what needs attention comes first. */
export function Grouped<T, G extends string>(props: {
  groups: [G, string][]
  items: T[]
  groupOf: (item: T) => G
  children: (item: T) => ReactNode
}) {
  return props.groups.map(([key, title]) => {
    const items = props.items.filter((i) => props.groupOf(i) === key)
    if (!items.length) return null
    return (
      <section key={key} className="space-y-2">
        <h2 className="text-base font-bold">{title} <span className="text-muted-foreground">({items.length})</span></h2>
        <div className={'stagger-grid grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-3 *:min-w-0'}>{items.map(props.children)}</div>
      </section>
    )
  })
}
