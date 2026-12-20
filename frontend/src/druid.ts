import type { EventRow, Review } from './coverage'

const forms = new Set(['Bear Form','Dire Bear Form','Cat Form','Travel Form','Aquatic Form',
  'Flight Form','Swift Flight Form','Moonkin Form','Tree of Life'])
const heals = new Set(['Rejuvenation','Wild Growth','Lifebloom','Regrowth'])

export function pairedBuffTime(rows: EventRow[]) {
  let start: number | null = null
  let total = 0
  for (const [at,kind] of rows) {
    if (kind === 'gain') {
      if (start !== null) return null
      start = at
    } else if (start === null) return null
    else if (kind === 'lose') {
      if (at <= start) return null
      total += at - start
      start = null
    }
  }
  return start === null ? total : null
}

export function druid(data: Review, id: string, duration: number) {
  const roster = new Set(data.players.map(p => p.id))
  const events = data.events.filter(([at]) => Number.isFinite(at) && at >= 0 && at <= duration)
    .sort((a,b) => a[0]-b[0])
  const casts = events.filter(e => e[1] === 'cast' && e[2] === id)
  const groups = new Map<string,EventRow[]>()
  for (const e of events) {
    const [,kind,source,target,,spell] = e
    if (source !== id || !roster.has(target) || !heals.has(spell) || !['gain','renew','lose'].includes(kind)) continue
    const key = spell + ':' + target
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(e)
  }
  return {
    forms: casts.filter(e => forms.has(e[5])),
    utility: casts.filter(e => ['Innervate','Tranquility','Rebirth','Remove Curse','Abolish Poison'].includes(e[5])),
    tide: events.filter(e => e[3] === id && ['gain','renew'].includes(e[1]) && /^Mana Tide( Totem)?$/.test(e[5])),
    hots: Array.from(groups, ([key,events]) => ({
      key, events,
      applications: events.filter(e => e[1] === 'gain' && e[0] > 0).length,
      refreshes: events.filter(e => e[1] === 'renew').length,
      covered: data.incomplete.includes('buffs') || duration <= 0 ? null : pairedBuffTime(events),
    })),
  }
}
