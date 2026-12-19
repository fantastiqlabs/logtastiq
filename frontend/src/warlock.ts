import { time, type Review } from './coverage.ts'
import { provider, type Plan } from './planner.ts'

const dots = new Set(['Corruption', 'Immolate', 'Unstable Affliction', 'Curse of Agony', 'Curse of Doom'])
const curse = (spell:string) => spell?.startsWith('Curse of ')

export function cursePlans(plans:Plan[], review:Review, id:string) {
  return plans.filter(p => p.job === 'Debuff' && p.spell.split('|').some(s => curse(s.trim()))
    && [p.primary,p.backup].some(name => provider(review.players,name) === id))
}

export function warlock(review:Review, id:string, duration:number) {
  const players = new Map(review.players.map(p => [p.id,p.name]))
  const events = review.events.filter(([at,,source]) => at >= 0 && at <= duration && players.has(source))
    .sort((a,b) => a[0]-b[0])
  const taps = events.filter(([,kind,source,,,spell]) => source === id && kind === 'cast' && spell === 'Life Tap')
    .map(e => e[0])
  const casts = events.filter(([,kind,source,,,spell]) => source === id && kind === 'cast' && curse(spell))
  const effects = events.filter(([,kind,,target,,spell]) => target && ['apply','refresh','remove'].includes(kind)
    && (dots.has(spell) || curse(spell)))
  const groups = new Map<string,typeof effects>()
  for (const event of effects) {
    const key = JSON.stringify([event[3],event[5]])
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(event)
  }
  // A change of curse by the same player can also replace an active curse.
  const changes = effects.filter(([,kind,source,,,spell]) => source === id && curse(spell) && kind === 'apply')
  const rows = [...groups.values()].flatMap(group => {
    const mine = group.find(e => e[2] === id)
    if (!mine) return []
    const [,,,target,name,spell] = mine
    const evidence:string[] = []
    const active = new Set<string>()
    let start:number|null = null
    let covered = 0
    let uncertain = review.incomplete.includes('effects') || !Number.isFinite(duration) || duration <= 0
    const timeline = curse(spell) ? [...group,...changes.filter(e => e[3] === target && e[5] !== spell)]
      .sort((a,b) => a[0]-b[0]) : group
    for (const [at,kind,source,,,ability] of timeline) {
      if (ability !== spell) {
        if (start !== null) {
          evidence.push(time(at)+' · '+ability+' · possible overwrite')
          uncertain = true
        }
        continue
      }
      const own = source === id
      const replacement = curse(spell) && kind !== 'remove' &&
        (own ? [...active].some(other => other !== id) : active.has(id))
      if (own || curse(spell)) {
        evidence.push(time(at)+' · '+players.get(source)+' · '+kind+(replacement?' · possible overwrite':''))
      }
      if (kind === 'remove') active.delete(source)
      else active.add(source)
      if (replacement) uncertain = true
      if (!own) continue
      if (kind === 'remove') {
        if (start === null) uncertain = true
        else covered += at-start
        start = null
      } else {
        if ((kind === 'refresh') !== (start !== null)) uncertain = true
        start ??= at
      }
    }
    if (start !== null) covered += duration-start
    return [{target,name,spell,evidence,percent:uncertain ? null : 100*covered/duration}]
  })
  return {taps, casts, dots:rows.filter(r => dots.has(r.spell)), curses:rows.filter(r => curse(r.spell))}
}
