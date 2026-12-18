export type Cast = [number, string]
export type Peer = {
  code: string; fight: number; duration: number; spec: string; casts: Cast[]
  hps?: number; overhealing_pct?: number; dispels?: number; damage_taken_per_s?: number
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

export function medianMetric<T extends keyof Peer>(peers: Peer[], key: T, durationKey: keyof Peer = 'duration' as const) {
  const values = peers
    .map(p => {
      const val = p[key]
      if (val == null) return null
      const dur = p[durationKey] as number
      if (dur == null || dur <= 0) return null
      // For per-second metrics, return as-is; for counts, divide by duration in seconds
      if (key === 'dispels') return val / (dur / 1000)
      return val
    })
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b)
  const mid = Math.floor(values.length / 2)
  return values.length ? (values[mid] + values[values.length - 1 - mid]) / 2 : null
}
