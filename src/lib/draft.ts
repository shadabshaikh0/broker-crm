import { useEffect, useState } from 'react'

/** What has been typed into a new entry, kept on this device until it is saved or cleared. */
export type Draft = 'lead' | 'property'

const key = (draft: Draft) => `broker-crm-draft-${draft}`

function read(draft: Draft): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(key(draft)) ?? '{}') as Record<string, unknown>
  } catch {
    return {}
  }
}

export const hasDraft = (draft: Draft) => Object.keys(read(draft)).length > 0

export function clearDraft(draft: Draft) {
  try {
    localStorage.removeItem(key(draft))
  } catch {
    // Nothing was stored.
  }
}

export const clearDrafts = () => (['lead', 'property'] as const).forEach(clearDraft)

/** Like useState, but a new entry's value survives closing the form. */
export function useKept<T>(draft: Draft | undefined, field: string, initial: T) {
  const [value, set] = useState<T>(() => {
    const saved = draft ? read(draft) : {}
    return field in saved ? (saved[field] as T) : initial
  })
  useEffect(() => {
    if (!draft) return
    const { [field]: _, ...others } = read(draft)
    // Only what differs from an untouched form counts as typed.
    const next = JSON.stringify(value) === JSON.stringify(initial) ? others : { ...others, [field]: value }
    try {
      if (Object.keys(next).length) localStorage.setItem(key(draft), JSON.stringify(next))
      else localStorage.removeItem(key(draft))
    } catch {
      // Storage is full or blocked: the form still works.
    }
    // `initial` is rebuilt on every render, so it must not trigger this.
  }, [draft, field, value])
  return [value, set] as const
}
