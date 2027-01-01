/** Phone browsers refuse a share of more than this many files. */
export const SHARE_LIMIT = 10

/** Splits into shares a phone will accept, keeping each flat's pictures together. */
export function batches<T>(groups: T[][], limit = SHARE_LIMIT): T[][] {
  const out: T[][] = []
  for (const group of groups) {
    const last = out[out.length - 1]
    if (last && last.length + group.length <= limit) last.push(...group)
    else out.push(group.slice(0, limit))
  }
  return out
}
