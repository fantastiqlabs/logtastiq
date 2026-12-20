import type { EventRow } from './coverage'

export function coverage(events:EventRow[]) {
  let start:number|null = null
  let total = 0
  for (const [at,kind] of events) {
    if (kind === 'apply') {
      if (start !== null) return null
      start = at
    } else if (start === null) return null
    else if (kind === 'remove') {
      if (at <= start) return null
      total += at-start
      start = null
    }
  }
  return start === null ? total : null
}
