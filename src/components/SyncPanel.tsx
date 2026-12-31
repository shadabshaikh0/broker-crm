import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { createMySheet, keepThisDevice, loadFromSheet, retry, signIn, signOut, useSync, type Status } from '@/data/google/sync'

const label: Record<Status, string> = {
  signed_out: 'Your data is only on this device.',
  working: 'Talking to Google…',
  saved: 'Saved to your Google Sheet.',
  waiting: 'Saving…',
  offline: 'No internet. Changes will be sent when you are back online.',
  reconnect: 'Sign in again to keep saving. Your changes are safe on this device.',
  first_time: 'Create your Google Sheet:',
  choose: 'Your Sheet and this device differ. Which one is right?',
  error: 'Could not save to your Sheet.',
}

export function SyncPanel() {
  const { status, email, sheetId, message, stuck } = useSync()
  return (
    <div className="space-y-2 *:data-[slot=button]:h-11 *:data-[slot=button]:w-full *:data-[slot=button]:font-bold">
      {email && (
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
            {email[0].toUpperCase()}
          </span>
          <p className="min-w-0 text-sm">Signed in as <span className="block truncate font-bold">{email}</span></p>
        </div>
      )}
      <p role="status" className="text-sm font-semibold">{label[status]}</p>
      {message && <p className="text-sm text-destructive">{message}</p>}
      {status === 'signed_out' && <Button onClick={signIn}>Sign in with Google</Button>}
      {status === 'reconnect' && <Button onClick={signIn}>Sign in with Google</Button>}
      {status === 'error' && <Button onClick={retry}>Try again</Button>}
      {status === 'error' && <Button variant="outline" onClick={signIn}>Sign in again</Button>}
      {status === 'first_time' && (
        <>
          <Button onClick={() => createMySheet(false)}>Start with an empty Sheet</Button>
          <Button variant="outline" onClick={() => createMySheet(true)}>Copy what is on this device</Button>
        </>
      )}
      {status === 'choose' && (
        <>
          <Button onClick={() => confirm('Replace what is on this device with your Sheet?') && loadFromSheet()}>Use my Sheet</Button>
          <Button variant="outline" onClick={() => confirm('Replace your Sheet with what is on this device?') && keepThisDevice()}>Use this device</Button>
        </>
      )}
      {sheetId && (
        <Button asChild variant="outline">
          <a href={`https://docs.google.com/spreadsheets/d/${sheetId}`} target="_blank" rel="noreferrer">Open my Sheet</a>
        </Button>
      )}
      {email && (
        <Button variant="ghost"
          onClick={() => confirm('Sign out? Changes are saved to your Google Drive first. Records that are safely there are removed from this device.') && signOut()}>
          Sign out
        </Button>
      )}
      {stuck && (
        <Button variant="outline" onClick={() => signOut({ keep: true })}>Sign out and keep records on this device</Button>
      )}
    </div>
  )
}

/** Kept apart from Sign out, so it is not tapped by mistake. */
export function DisconnectGoogle() {
  const { email } = useSync()
  if (!email) return null
  return (
    <div className="mt-8 text-center">
      <Button variant="link" className="h-11 text-destructive"
        onClick={() => confirm('Remove this app’s access to your Google account on all your devices? Your records are saved to your Drive first, then removed from this device.') && signOut({ disconnect: true })}>
        Disconnect Google
      </Button>
    </div>
  )
}

/** Shown on every screen when the broker has to do something. */
export function SyncBanner() {
  const { status, enabled } = useSync()
  if (!enabled || !['reconnect', 'choose', 'first_time', 'error', 'offline'].includes(status)) return null
  return (
    <Link to="/profile" className="press mb-3 block rounded-2xl bg-[#fdefcf] p-3 text-sm font-bold text-[#7a4f00]">
      {status === 'offline' ? label.offline : `${label[status]} Open Profile`}
    </Link>
  )
}
