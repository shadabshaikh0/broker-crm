import { Building2, Users, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { signIn, useSync } from '@/data/google/sync'
import { resetDemo, startEmpty } from '@/data/store'

const points = [
  [Users, 'Note what each customer wants'],
  [Building2, 'Add your flats and see who they suit'],
  [Send, 'Send them on WhatsApp'],
] as const

/** The first thing a new broker sees, instead of someone else's made-up records. */
export function Welcome() {
  const { enabled } = useSync()
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-primary">Broker CRM</h1>
        <p className="mt-1 text-muted-foreground">Your customers and flats, in one place. Free.</p>
      </div>
      <ul className="space-y-3">
        {points.map(([Icon, text]) => (
          <li key={text} className="flex items-center gap-3 font-semibold">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Icon className="size-5" aria-hidden /></span>
            {text}
          </li>
        ))}
      </ul>
      <div className="space-y-2 *:h-12 *:w-full *:text-base *:font-bold">
        {enabled && <Button onClick={signIn}>Sign in with Google</Button>}
        <Button variant={enabled ? 'outline' : 'default'} onClick={startEmpty}>Start without signing in</Button>
        <Button variant="ghost" onClick={resetDemo}>Try with sample data</Button>
      </div>
      <p className="text-center text-[13px] text-muted-foreground">
        Signing in saves your records to your own Google Drive. <a href="/privacy.html" className="underline">Privacy policy</a>
      </p>
    </main>
  )
}
