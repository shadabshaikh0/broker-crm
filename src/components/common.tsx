import { UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { MatchKind } from '@/domain/matching'
import type { Stage } from '@/domain/types'
import { cn } from '@/lib/utils'

export const stageLabel: Record<Stage, string> = {
  new: 'New', contacted: 'Contacted', interested: 'Interested', visit: 'Site visit',
  negotiation: 'Negotiation', closed: 'Closed', lost: 'Lost',
}

const kindStyle: Record<MatchKind, [string, string]> = {
  exact: ['Exact', 'bg-[#ddf3e7] text-[#14603f]'],
  near: ['Near', 'bg-[#fdefcf] text-[#7a4f00]'],
  verify: ['Verify', 'bg-[#dcebf7] text-[#1d4e73]'],
}

export const KindBadge = ({ kind }: { kind: MatchKind }) => (
  <Badge className={kindStyle[kind][1]}>{kindStyle[kind][0]}</Badge>
)

/** Full screen on phones, side panel from the sm breakpoint. */
export function Panel(props: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  /** Short content: a bottom sheet on phones instead of full screen. */
  compact?: boolean
}) {
  return (
    <Sheet open={props.open} onOpenChange={(open) => !open && props.onClose()}>
      <SheetContent
        className={cn(
          'w-full! max-w-none! gap-0 overflow-y-auto sm:max-w-lg!',
          props.compact && 'max-sm:top-auto! max-sm:h-auto! max-sm:max-h-[92dvh] max-sm:rounded-t-[28px]',
        )}
      >
        <SheetHeader className="pr-14">
          <SheetTitle className="text-lg font-bold">{props.title}</SheetTitle>
          <SheetDescription className={props.description ? '' : 'sr-only'}>
            {props.description ?? props.title}
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-8">{props.children}</div>
      </SheetContent>
    </Sheet>
  )
}

export function Page(props: {
  title: string
  eyebrow?: string
  subtitle?: ReactNode
  action?: ReactNode
  children: ReactNode
}) {
  const tab = ['/', '/leads', '/properties', '/follow-ups'].includes(useLocation().pathname)
  return (
    <div className="stagger space-y-4">
      <header className="hero -mx-4 -mt-4 flex items-center justify-between gap-3 rounded-b-[22px] bg-primary px-5 pt-7 pb-5 text-primary-foreground md:mx-0 md:mt-0 md:rounded-[22px]">
        <div className="min-w-0">
          {props.eyebrow && <p className="text-sm text-(--hero-sub)">{props.eyebrow}</p>}
          <h1 className="text-[28px] leading-tight font-bold">{props.title}</h1>
          {props.subtitle && <p className="mt-1.5 text-sm text-(--hero-sub)">{props.subtitle}</p>}
        </div>
        <div className="flex shrink-0">
          {tab && (
            <Link to="/profile" aria-label="Profile and settings"
              className="press grid size-11 shrink-0 place-items-center rounded-full bg-white/15 md:hidden">
              <UserRound className="size-5" aria-hidden />
            </Link>
          )}
          {props.action && (
            <div className="shrink-0 [&_[data-slot=button]]:border-transparent [&_[data-slot=button]]:bg-white [&_[data-slot=button]]:px-4 [&_[data-slot=button]]:font-bold [&_[data-slot=button]]:text-primary">
              {props.action}
            </div>
          )}
        </div>
      </header>
      {props.children}
    </div>
  )
}

/** Keeps a long form's Save button in reach. */
export const SaveBar = ({ children }: { children: ReactNode }) => (
  <div className="sticky bottom-0 z-10 -mx-4 -mb-8 border-t bg-popover px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{children}</div>
)

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{children}</p>
)

export const Row = ({ className, children }: { className?: string; children: ReactNode }) => (
  <Card className={cn('gap-1 border-[1.5px] border-transparent p-4 shadow-(--shadow-soft) ring-0', className)}>{children}</Card>
)

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error && <span role="alert" className="block text-sm text-destructive">{error}</span>}
    </label>
  )
}

export function Chips<T extends string | number>(props: {
  label: string
  options: readonly (readonly [T, string])[]
  value: T[]
  onChange: (value: T[]) => void
  single?: boolean
  error?: string
}) {
  return (
    <fieldset className="space-y-1">
      <legend className="mb-1 text-sm font-medium">{props.label}</legend>
      <div className="flex flex-wrap gap-2">
        {props.options.map(([key, text]) => {
          const on = props.value.includes(key)
          return (
            <button
              type="button"
              key={key}
              aria-pressed={on}
              className={cn(
                'press min-h-11 rounded-full border px-4 text-sm font-semibold',
                on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card',
              )}
              onClick={() =>
                props.onChange(props.single ? [key] : on ? props.value.filter((v) => v !== key) : [...props.value, key])
              }
            >
              {text}
            </button>
          )
        })}
      </div>
      {props.error && <p role="alert" className="text-sm text-destructive">{props.error}</p>}
    </fieldset>
  )
}
