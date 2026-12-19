import type { EventRow, Review } from './coverage'

type Sample = {id:string; at:number; spell:string; percent:number|null; cost:number|null}
export type RageReplay = {rage?:Sample[]; incomplete:string[]}

function coverage(events:EventRow[]) {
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

export function warrior(data:Review, id:string, duration:number, replay?:RageReplay) {
  const valid = (at:number) => Number.isFinite(at) && at >= 0 && at <= duration
  const selected = data.players.some(p => p.id === id && p.className === 'Warrior')
  const events = selected ? data.events.filter(e => valid(e[0])).sort((a,b) => a[0]-b[0]) : []
  const casts = events.filter(e => e[1] === 'cast' && e[2] === id)
  const executes = casts.filter(e => e[5] === 'Execute')
  const sunder = events.filter(e => e[5] === 'Sunder Armor' && e[3] && ['apply','refresh','remove'].includes(e[1]))
  const ids = new Set(sunder.filter(e => e[2] === id).map(e => e[3]))
  const targets = Array.from(ids,target => {
    const all = sunder.filter(e => e[3] === target)
    const mine = all.filter(e => e[2] === id)
    const shared = all.length !== mine.length
    const covered = shared || data.incomplete.includes('effects') ? null : coverage(mine)
    return {id:target,name:mine[0][4],events:mine,shared,covered}
  })
  const rage = selected ? (replay?.rage ?? []).filter(s => s.id === id && valid(s.at)).sort((a,b) => a.at-b.at) : []
  return {executes,targets,rage,partial:data.incomplete.includes('casts')}
}
