import type { EventRow, Review } from './coverage'
import { coverage } from './pairedCoverage.ts'

const defensive = new Set(['Divine Protection','Divine Shield','Holy Shield','Lay on Hands',
  'Blessing of Protection','Blessing of Sacrifice','Hand of Protection','Hand of Sacrifice','Divine Sacrifice'])
const judgement = /^Judge?ment(?: of .+)?$/

export function paladin(data:Review, id:string, duration:number) {
  const selected = data.players.some(p => p.id === id && p.className === 'Paladin')
  const events = selected ? data.events.filter(e => Array.isArray(e) && typeof e[5] === 'string' && Number.isFinite(e[0]) && e[0]>=0 && e[0]<=duration)
    .sort((a,b) => a[0]-b[0]) : []
  const mine = events.filter(e => e[2] === id)
  const casts = mine.filter(e => e[1] === 'cast')
  const blessings = mine.filter(e => /^(Greater )?Blessing of .+/.test(e[5]) &&
    (e[1] === 'cast' || (e[3] && ['gain','renew','lose'].includes(e[1]))))
  const cooldowns = casts.filter(e => defensive.has(e[5]))
  const judgements = casts.filter(e => judgement.test(e[5]))
  const groups = new Map<string,EventRow[]>()
  for (const e of events) {
    if (!judgement.test(e[5]) || !e[3] || !['apply','refresh','remove'].includes(e[1])) continue
    const key = JSON.stringify([e[3],e[5]])
    const rows = groups.get(key) ?? []
    rows.push(e)
    groups.set(key,rows)
  }
  const targets = Array.from(groups).flatMap(([key,rows]) => {
    const own = rows.filter(e => e[2] === id)
    if (!own.length) return []
    const shared = own.length !== rows.length
    const covered = shared || data.incomplete.includes('effects') ? null : coverage(own)
    return [{key,events:own,shared,covered}]
  })
  return {blessings,judgements,cooldowns,targets}
}
