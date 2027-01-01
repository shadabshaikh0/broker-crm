import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { drawPictures } from '@/data/card'
import { batches } from '@/domain/batches'
import type { Property } from '@/domain/types'

interface Card { file: File; url: string }

/** The pictures for the chosen flats, and the button that sends them. */
export function PhotoShare({ properties, signature, message, onShared }: {
  properties: Property[]
  signature: string
  message: string
  onShared: () => void
}) {
  const [parts, setParts] = useState<Card[][]>()
  const [sentParts, setSentParts] = useState<number[]>([])
  const [note, setNote] = useState('')

  // Drawn in advance: phones only open the share menu straight after a tap.
  useEffect(() => {
    let gone = false
    let made: Card[][] = []
    Promise.all(properties.map((p, i) => drawPictures(p, properties.length > 1 ? i + 1 : 0, signature)))
      .then((flats) => {
        if (gone) return
        made = batches(flats).map((files) => files.map((file) => ({ file, url: URL.createObjectURL(file) })))
        setParts(made)
      })
      .catch(() => setNote('Could not make the pictures. You can still send the message.'))
    return () => {
      gone = true
      made.flat().forEach((c) => URL.revokeObjectURL(c.url))
    }
  }, [properties, signature])

  const cards = parts?.flat() ?? []
  const first = parts?.[0]?.map((c) => c.file) ?? []
  const canShare = !!first.length && !!navigator.canShare?.({ files: first })

  async function send(part: number) {
    const files = parts![part].map((c) => c.file)
    // A spare copy, because WhatsApp sometimes drops the text sent with pictures.
    void navigator.clipboard?.writeText(message).catch(() => {})
    try {
      // The message goes once, with the first part.
      await navigator.share(part ? { files } : { files, text: message })
      setSentParts((list) => [...list, part])
      setNote('If the message did not go with the pictures, paste it. It is copied.')
      onShared()
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setNote('Sharing did not work here. Save the pictures below instead.')
    }
  }

  return (
    <div className="space-y-2">
      {!parts && !note && <p role="status" className="text-sm text-muted-foreground">Making pictures…</p>}
      {parts && (
        <>
          <p className="text-sm font-semibold">{cards.length} {cards.length === 1 ? 'picture' : 'pictures'}</p>
          <div className="grid grid-cols-3 gap-2">
            {cards.map((c) => (
              <a key={c.url} href={c.url} download={c.file.name} aria-label={`Save ${c.file.name}`}>
                <img src={c.url} alt="" className="aspect-square w-full rounded-md border bg-card object-contain" />
              </a>
            ))}
          </div>
          {parts.length > 1 && canShare && (
            <p className="text-sm text-muted-foreground">A phone sends 10 pictures at a time, so send each part.</p>
          )}
          {canShare
            ? parts.map((part, i) => (
              <Button key={i} className="h-11 w-full font-bold" variant={sentParts.includes(i) ? 'outline' : 'default'} onClick={() => send(i)}>
                Send {parts.length > 1 ? `part ${i + 1} of ${parts.length} (${part.length} photos)` : part.length === 1 ? 'photo' : `${part.length} photos`}
                {sentParts.includes(i) && ' again'}
              </Button>
            ))
            : <p className="text-sm text-muted-foreground">This browser cannot send pictures to WhatsApp. Tap a picture to save it, then attach it yourself.</p>}
        </>
      )}
      {note && <p role="status" className="text-sm font-semibold">{note}</p>}
    </div>
  )
}
