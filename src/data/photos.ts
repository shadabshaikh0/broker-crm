import { useEffect, useState } from 'react'

// Photos are too big for localStorage, so they live in IndexedDB on this device.
const STORE = 'photos'

function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('broker-crm-photos', 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction(STORE, mode)
      const request = work(tx.objectStore(STORE))
      tx.oncomplete = () => (db.close(), resolve(request.result))
      tx.onabort = tx.onerror = () => (db.close(), reject(tx.error))
    }
  })
}

/** Screens waiting for a photo that has not arrived yet. */
const arrivals = new Set<(id: string) => void>()

export const putPhoto = async (id: string, blob: Blob) => {
  await run('readwrite', (s) => s.put(blob, id))
  arrivals.forEach((tell) => tell(id))
}
export const deletePhoto = (id: string) => run('readwrite', (s) => s.delete(id))
export const clearPhotos = () => run('readwrite', (s) => s.clear())

export const getPhoto = (id: string) => run<Blob | undefined>('readonly', (s) => s.get(id))

/** Shrinks a camera photo to at most 1280px on its long side. */
export async function compressPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read photo'))), 'image/jpeg', 0.75),
  )
}

export function usePhoto(id: string | undefined) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let made: string | undefined
    let gone = false
    setUrl(undefined)
    const load = () =>
      id && getPhoto(id)
        .then((blob) => {
          if (blob && !gone && !made) setUrl((made = URL.createObjectURL(blob)))
        })
        .catch(() => {})
    const arrived = (put: string) => void (put === id && load())
    arrivals.add(arrived)
    void load()
    return () => {
      arrivals.delete(arrived)
      gone = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [id])
  return url
}
