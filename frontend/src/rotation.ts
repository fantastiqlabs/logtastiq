export type Cast = [number, string]
export type Peer = { code: string; fight: number; duration: number; spec: string | null; casts: Cast[] }

export function knownSpec(value?: string | null) {
  const spec = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return ['', 'unknown', 'unspecified', 'none', 'n/a', 'unavailable'].includes(spec) ? null : spec
}

export function sameSpec(left?: string | null, right?: string | null) {
  const spec = knownSpec(left)
  return spec !== null && spec === knownSpec(right)
}

export function opportunities(times: number[], start: number, end: number, cooldown: number) {
  if (start < 0 || end <= start || cooldown < 1000) return null
  const uses = times.filter(t => t >= start && t < end)
  const previous = times.filter(t => t < start).pop()
  const first = previous == null ? start : Math.max(start, previous + cooldown)
  const possible = Math.max(0, Math.ceil((end - first) / cooldown))
  const conflicts = times.some((t, i) => i > 0 && t >= start && t < end && t - times[i - 1] < cooldown)
  const ready = uses.length ? uses[uses.length - 1] + cooldown : first
  return { uses: uses.length, possible, conflicts, ready: ready < end ? ready : null }
}

export function medianRate(peers: Peer[], spell: string) {
  const values = peers.map(p => p.casts.filter(c => c[1] === spell).length * 60000 / p.duration).sort((a,b) => a - b)
  const mid = Math.floor(values.length / 2)
  return values.length ? (values[mid] + values[values.length - 1 - mid]) / 2 : null
}
