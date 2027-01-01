import { useEffect, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'

interface Message { id: number; text: string; undo: () => void }

let current: Message | undefined
let count = 0
const listeners = new Set<() => void>()
const show = (next: Message | undefined) => {
  current = next
  listeners.forEach((l) => l())
}

/** Says what a tap just did, and offers to take it back. */
export const offerUndo = (text: string, undo: () => void) => show({ id: ++count, text, undo })

export function UndoBar() {
  const message = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => current)
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => show(undefined), 6000)
    return () => clearTimeout(timer)
  }, [message])
  // The live region stays on screen so each new message is announced.
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-36 z-50 flex justify-center px-4 md:bottom-6">
      {message && (
        <div key={message.id} className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-foreground py-1 pr-1 pl-4 text-sm font-semibold text-background shadow-lg animate-in fade-in slide-in-from-bottom-4">
          <span className="min-w-0 flex-1">{message.text}</span>
          <Button variant="ghost" className="h-11 font-bold text-background hover:bg-white/15 hover:text-background"
            onClick={() => { message.undo(); show(undefined) }}>
            Undo
          </Button>
        </div>
      )}
    </div>
  )
}
