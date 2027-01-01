import { describe, expect, it } from 'vitest'
import { batches } from './batches'

describe('share batches', () => {
  const flat = (name: string, n: number) => Array.from({ length: n }, () => name)
  it('keeps each flat together within ten files', () => {
    expect(batches([flat('a', 8)]).map((b) => b.length)).toEqual([8])
    expect(batches([flat('a', 8), flat('b', 8)]).map((b) => b.length)).toEqual([8, 8])
    expect(batches([flat('a', 4), flat('b', 6), flat('c', 1)]).map((b) => b.length)).toEqual([10, 1])
    expect(batches([])).toEqual([])
  })
})
