import type { EventRow, Review } from './coverage'
import type { Member } from './averages'
import type { ProfilePull, Reference } from './deficits'
import { pairedBuffTime } from './druid.ts'
import { roleReview } from './role-review.ts'

const healing = new Set(['Healing Wave','Lesser Healing Wave','Chain Heal','Riptide'])

export function shaman(data:Review, player:Member, role:string|undefined, pull:ProfilePull, refs:Reference[]) {
  const id = String(player.id)
  const {start_time_ms:start,duration_ms:duration} = pull.fight
  if (player.subType !== 'Shaman' || !pull.fight.friendly_players.includes(player.id) ||
      !data.players.some(p => p.id === id && p.className === 'Shaman')) return null

  const events = data.events.filter(e => Array.isArray(e) && e[2] === id &&
    Number.isFinite(e[0]) && e[0] >= 0 && e[0] <= duration && typeof e[5] === 'string')
    .sort((a,b) => a[0]-b[0])
  const roster = new Set(data.players.map(p => p.id))
  const groups = new Map<string,EventRow[]>()
  for (const e of events) {
    const [,kind,,target,,spell] = e
    if (!spell.endsWith(' Totem') || !['gain','renew','lose'].includes(kind) ||
        !roster.has(target)) continue
    const key = spell + ':' + target
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(e)
  }

  type Interrupt = {type:string; timestamp:number; sourceID:number; targetID?:number; extraAbilityGameID?:number}
  const stream = pull.events.interrupts as {data?:Interrupt[]; nextPageTimestamp?:number; incomplete?:boolean} | undefined
  const interrupts = Array.isArray(stream?.data) ? stream.data
    .filter(e => e?.type === 'interrupt' && e.sourceID === player.id && Number.isFinite(e.timestamp)
      && e.timestamp >= start && e.timestamp <= start+duration)
    .sort((a,b) => a.timestamp-b.timestamp) : null
  const comparison = roleReview(pull,player,'healers',role === 'healers' && player.specName ? refs : [],false)
    .find(m => m.metric === 'overheal')!
  return {
    efficiency: comparison.current == null ? null : 100-comparison.current,
    mean: comparison.mean == null ? null : 100-comparison.mean,
    samples: comparison.kills,
    drops: events.filter(e => e[1] === 'cast' && e[5].endsWith(' Totem')),
    casts: events.filter(e => e[1] === 'cast' && healing.has(e[5])),
    totems: Array.from(groups, ([key,rows]) => {
      const tied = rows.some((r,i) => i > 0 && rows[i-1][0] === r[0])
      const covered = data.incomplete.includes('buffs') || !(duration > 0) || tied
        ? null : pairedBuffTime(rows)
      return {key, rows, covered}
    }),
    interrupts,
    partial: !!stream?.incomplete || stream?.nextPageTimestamp != null ||
      (Array.isArray(stream?.data) && stream.data.some(e =>
        !e?.type || !Number.isFinite(e.timestamp) || !Number.isInteger(e.sourceID))),
  }
}
