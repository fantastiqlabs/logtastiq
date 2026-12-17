export type EventRow = [time: number, kind: string, source: string, target: string, name: string, spell: string, amount?: number | null]
export type Player = { id: string; name: string; className?: string }
export type Review = { plan?: EventRow[]; size?: number; players: Player[]; events: EventRow[]; incomplete: string[] }
export type Pull = { references?: { label: string; url: string; code: string; fight: number; duration: number }[]; site?: string; encounter?: number; difficulty?: number | null; id: number; boss: string; duration: number; url?: string; data?: Review }
export type Sample = Pull & { data: Review }
export const unique = (names: string[]) => [...new Set(names)].sort()
export const time = (ms: number) => (ms / 1000).toFixed(1) + 's'

export function playerClass(player: Player, events: EventRow[]) {
  if (player.className) return player.className
  return events.some(([, kind, source,,, spell]) => source === player.id && ['cast', 'apply'].includes(kind)
    && /^(Curse of |Shadow Bolt$|Life Tap$|Corruption$)/.test(spell)) ? 'Warlock' : 'Unknown'
}

export function coverage(events: EventRow[], target: string, spell: string, source: string, start: number, end: number) {
  const active = new Set<string>()
  const gaps: string[] = []
  const evidence: string[] = []
  const providers = new Set<string>()
  let priorTarget = ''
  let since = start
  let covered = 0
  let uncertain = false
  for (const [at, kind, actor, id,, ability] of events) {
    if (at > end) break
    if (source && actor === source && ability === spell && kind === 'apply') {
      if (priorTarget && priorTarget !== id && id === target) evidence.push(time(at) + ' · switched target')
      priorTarget = id
    }
    const relevant = id === target && spell === ability
    if (kind === 'death' && (id === source || id === target)) {
      evidence.push(time(at) + ' · death')
      if (id !== target) continue
    } else if (!relevant) continue
    if (['cast', 'immune'].includes(kind) && source && actor !== source) continue
    if (['apply', 'refresh', 'gain', 'renew'].includes(kind)) {
      if (providers.size && !providers.has(actor)) {
        evidence.push(time(at) + ' · possible overlap or replacement')
        uncertain = true
      }
      providers.add(actor)
    }
    if (['remove', 'lose'].includes(kind)) providers.delete(actor)
    if (['dispel', 'death'].includes(kind)) providers.clear()
    if (source && actor !== source && !['death', 'dispel'].includes(kind)) {
      if (['apply', 'refresh'].includes(kind)) evidence.push(time(at) + ' · another provider')
      continue
    }
    const until = Math.max(start, at)
    const before = active.size
    if (['apply', 'refresh', 'gain', 'renew'].includes(kind)) {
      if (!before && ['refresh', 'renew'].includes(kind)) uncertain = true
      active.add(actor)
    } else if (['remove', 'lose'].includes(kind)) {
      if (!active.delete(actor)) uncertain = true
    } else if (['death', 'dispel'].includes(kind)) active.clear()
    if (before && !active.size) {
      covered += until - since
      since = until
    } else if (!before && active.size) {
      if (until > since) gaps.push(time(since) + '–' + time(until))
      since = until
    }
    if (kind !== 'death') evidence.push(time(at) + ' · ' + kind)
  }
  if (active.size) covered += end - since
  else if (end > since) gaps.push(time(since) + '–' + time(end))
  return { covered, gaps, evidence, uncertain }
}
