import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Row } from './common'

/** Chrome's offer to install, kept until the broker taps Add. */
interface InstallEvent extends Event { prompt: () => Promise<void> }
let offer: InstallEvent | undefined
const listeners = new Set<() => void>()
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  offer = e as InstallEvent
  listeners.forEach((l) => l())
})

const HIDDEN = 'broker-crm-install-hidden'

export function InstallCard() {
  const [, redraw] = useState(0)
  const [hidden, setHidden] = useState(() => !!localStorage.getItem(HIDDEN))
  useEffect(() => {
    const l = () => redraw((n) => n + 1)
    listeners.add(l)
    return () => void listeners.delete(l)
  }, [])

  // Safari has no install button, so an iPhone needs the steps in words.
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const installed = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
  if (hidden || installed || (!offer && !iphone)) return null

  const hide = () => {
    localStorage.setItem(HIDDEN, '1')
    setHidden(true)
  }

  return (
    <Row className="gap-3">
      <p className="text-base font-bold">Put BrokerNote on your home screen</p>
      <p className="text-sm text-muted-foreground">
        {offer
          ? 'Opens like any other app, even without internet.'
          : 'In Safari, tap Share, then Add to Home Screen. Sign in first: the home screen app keeps its own records.'}
      </p>
      <div className="flex gap-2 *:h-11 *:flex-1 *:font-bold">
        {offer && <Button onClick={() => { void offer!.prompt(); offer = undefined; hide() }}>Add</Button>}
        <Button variant="outline" onClick={hide}>Not now</Button>
      </div>
    </Row>
  )
}
