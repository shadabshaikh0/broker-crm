import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { drawCard } from '@/data/card'
import type { Property } from '@/domain/types'

interface Card { file: File; url: string }

/** The pictures for the chosen flats, and the button that sends them. */
export function PhotoShare({ properties, signature, message, onShared }: {
  properties: Property[]
  signature: string
  message: string
  onShared: () => void
}) {
  const [cards, setCards] = useState<Card[]>()
  const [note, setNote] = useState('')

  // Drawn in advance: phones only open the share menu straight after a tap.
  useEffect(() => {
    let gone = false
    let made: Card[] = []
    Promise.all(properties.map((p, i) => drawCard(p, properties.length > 1 ? i + 1 : 0, signature)))
      .then((files) => {
        if (gone) return
        made = files.map((file) => ({ file, url: URL.createObjectURL(file) }))
        setCards(made)
      })
      .catch(() => setNote('Could not make the pictures. You can still send the message.'))
    return () => {
      gone = true
      made.forEach((c) => URL.revokeObjectURL(c.url))
    }
  }, [properties, signature])

  const files = cards?.map((c) => c.file) ?? []
  const canShare = !!files.length && !!navigator.canShare?.({ files })

  async function send() {
    // A spare copy, because WhatsApp sometimes drops the text sent with pictures.
    void navigator.clipboard?.writeText(message).catch(() => {})
    try {
      await navigator.share({ files, text: message })
      setNote('If the message did not go with the pictures, paste it. It is copied.')
      onShared()
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setNote('Sharing did not work here. Save the pictures below instead.')
    }
  }

  return (
    <div className="space-y-2">
      {!cards && !note && <p role="status" className="text-sm text-muted-foreground">Making pictures…</p>}
      {cards && (
        <>
          <div className="flex snap-x gap-2 overflow-x-auto">
            {cards.map((c) => (
              <a key={c.url} href={c.url} download={c.file.name} aria-label={`Save ${c.file.name}`} className="w-32 shrink-0 snap-start">
                <img src={c.url} alt="" className="w-full rounded-xl border" />
              </a>
            ))}
          </div>
          {canShare
            ? <Button className="h-11 w-full font-bold" onClick={send}>Send {files.length === 1 ? 'photo' : 'photos'}</Button>
            : <p className="text-sm text-muted-foreground">This browser cannot send pictures to WhatsApp. Tap a picture to save it, then attach it yourself.</p>}
        </>
      )}
      {note && <p role="status" className="text-sm font-semibold">{note}</p>}
    </div>
  )
}
