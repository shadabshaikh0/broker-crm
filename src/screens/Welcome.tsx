import { BellRing, Search, Send, ShieldCheck, Sparkles, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { VideoLink } from '@/components/VideoLink'
import { signIn, useSync } from '@/data/google/sync'
import { resetDemo, startEmpty } from '@/data/store'

/** Why a broker should use this, in their words. Each line must stay true of the app. */
const reasons = [
  [ShieldCheck, 'Your customers stay yours', 'Saved on your phone and your own Google account. We keep no copy.'],
  [Search, 'No Excel, no Ctrl+F', 'Find anyone by name, number, area or budget.'],
  [Sparkles, 'Matches found for you', 'Add a flat and see who wants it.'],
  [BellRing, 'Know whom to call today', 'Calls, visits and owner checks in one list.'],
  [Send, 'WhatsApp in a few taps', 'Message and photos ready. Owner details left out.'],
  [WifiOff, 'Free, even without internet', 'Opens on your phone like any app.'],
] as const

/** The first thing a new broker sees, instead of someone else's made-up records. */
export function Welcome() {
  const { enabled } = useSync()
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-primary">BrokerNote</h1>
        <p className="font-semibold text-primary">Free CRM for property brokers</p>
        <p className="mt-2 text-lg font-bold">Stop searching old chats and sheets.</p>
        <p className="text-muted-foreground">Your customers and flats, in one place.</p>
      </div>
      <VideoLink />
      <ul className="space-y-3">
        {reasons.map(([Icon, title, text]) => (
          <li key={title} className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Icon className="size-5" aria-hidden /></span>
            <span>
              <span className="block font-bold">{title}</span>
              <span className="block text-sm text-muted-foreground">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="sticky bottom-0 space-y-2 bg-background py-2 *:h-12 *:w-full *:text-base *:font-bold">
        {enabled && <Button onClick={signIn}>Sign in with Google</Button>}
        <Button variant={enabled ? 'outline' : 'default'} onClick={startEmpty}>Start without signing in</Button>
        <Button variant="ghost" onClick={resetDemo}>Try with sample data</Button>
      </div>
      <p className="text-center text-sm text-muted-foreground">
        Signing in saves your records to your own Google Drive. <a href="/privacy.html" className="underline">Privacy policy</a>
      </p>
    </main>
  )
}
