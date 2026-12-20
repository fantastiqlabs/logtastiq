import type { EventRow, Review } from './coverage'
import type { Member } from './averages'
import type { ProfilePull, Reference } from './deficits'
import { pairedBuffTime } from './druid.ts'
import { roleReview } from './role-review.ts'

const healing = new Set(['Flash Heal','Greater Heal','Heal','Lesser Heal','Binding Heal',
  'Prayer of Mending','Prayer of Healing','Circle of Healing','Renew'])

export function priest(data:Review, player:Member, role:string|undefined, pull:ProfilePull, refs:Reference[]) {
  const id = String(player.id)
  const {start_time_ms:start,duration_ms:duration} = pull.fight
  if (player.subType !== 'Priest' || !pull.fight.friendly_players.includes(player.id) ||
      !data.players.some(p => p.id === id && p.className === 'Priest')) return null

  const events = data.events.filter(([at,,source]) => source === id && Number.isFinite(at) && at >= 0 && at <= duration)
    .sort((a,b) => a[0]-b[0])
  const groups = new Map<string,EventRow[]>()
  for (const e of events) {
    const [,kind,,target,,spell] = e
    if (spell !== 'Power Word: Shield' || !['gain','renew','lose'].includes(kind) ||
        !data.players.some(p => p.id === target)) continue
    if (!groups.has(target)) groups.set(target,[])
    groups.get(target)!.push(e)
  }

  type Dispel = {type:string; timestamp:number; sourceID:number; targetID?:number; extraAbilityGameID?:number}
  const stream = pull.events.dispels as {data?:Dispel[]; nextPageTimestamp?:number; incomplete?:boolean} | undefined
  const dispels = Array.isArray(stream?.data) ? stream.data
    .filter(e => e?.type === 'dispel' && e.sourceID === player.id && Number.isFinite(e.timestamp)
      && e.timestamp >= start && e.timestamp <= start+duration)
    .sort((a,b) => a.timestamp-b.timestamp) : null
  const comparison = roleReview(pull,player,'healers',role === 'healers' && player.specName ? refs : [],false)
    .find(m => m.metric === 'overheal')!
  return {
    efficiency: comparison.current == null ? null : 100-comparison.current,
    mean: comparison.mean == null ? null : 100-comparison.mean,
    samples: comparison.kills,
    casts: events.filter(e => e[1] === 'cast' && healing.has(e[5])),
    shields: Array.from(groups, ([target,rows]) => ({
      target, rows, covered: data.incomplete.includes('buffs') || duration <= 0 ? null : pairedBuffTime(rows),
    })),
    dispels, partial: (Array.isArray(stream?.data) && stream.data.some(e => e == null)) || !!stream?.incomplete || stream?.nextPageTimestamp != null,
  }
}
