import type { EventRow, Review } from './coverage'
import { coverage } from './pairedCoverage.ts'

type Sample = {id:string; at:number; spell:string; amount?:number; cost?:number}
export type ComboReplay = {combo?:Sample[]; incomplete:string[]}

const finishers = new Set(['Eviscerate','Rupture','Slice and Dice','Envenom','Kidney Shot','Expose Armor'])
const poisons = new Set(['Deadly Poison','Wound Poison','Crippling Poison','Mind-numbing Poison'])

export function rogue(data:Review, id:string, duration:number, replay?:ComboReplay) {
  const valid = (at:number) => Number.isFinite(at) && at >= 0 && at <= duration
  const selected = data.players.some(p => p.id === id && p.className === 'Rogue')
  const events = selected ? data.events.filter(e => valid(e[0])).sort((a,b) => a[0]-b[0]) : []
  const casts = events.filter(e => e[1] === 'cast' && e[2] === id && finishers.has(e[5]))
  const groups = new Map<string,EventRow[]>()
  for (const row of events) {
    const [,kind,,target,,spell] = row
    if (!target || !poisons.has(spell) || !['apply','refresh','remove'].includes(kind)) continue
    const key = target+'_'+spell
    const group = groups.get(key) ?? []
    group.push(row)
    groups.set(key,group)
  }
  const targets = Array.from(groups, ([key,rows]) => {
    const mine = rows.filter(e => e[2] === id)
    const shared = mine.length !== rows.length
    const covered = shared || data.incomplete.includes('effects') ? null : coverage(mine)
    return {key,events:mine,shared,covered}
  }).filter(t => t.events.length)
  const combo = selected ? (replay?.combo ?? []).filter(s => s.id === id && valid(s.at)).sort((a,b) => a.at-b.at) : []
  return {finishers:casts, poisons:targets, combo}
}
