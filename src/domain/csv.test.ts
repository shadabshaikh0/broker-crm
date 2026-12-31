import { describe, expect, it } from 'vitest'
import { toCsv } from './csv'

describe('toCsv', () => {
  it('quotes commas and quotes, and defuses formulas', () => {
    expect(toCsv(['a', 'b', 'c'], [['x, y', 'say "hi"', '=1+1']])).toBe('a,b,c\r\n"x, y","say ""hi""",\'=1+1')
  })
})
