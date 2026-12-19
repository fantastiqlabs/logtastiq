import {matches, measures, type Pull} from './averages.ts'

type Attempt = Omit<Pull['fight'], 'friendly_players'> & {start_time_ms:number; end_time_ms:number}

export function resetGap(fight:Attempt, fights:Attempt[]) {
  if (fight.kill !== false || !fight.difficulty || !fight.encounter_id || fight.duration_ms <= 0) return null
  const next = fights.filter(f => f.start_time_ms > fight.start_time_ms)
    .sort((a,b) => a.start_time_ms - b.start_time_ms)[0]
  if (!next || next.encounter_id !== fight.encounter_id || next.difficulty !== fight.difficulty) return null
  const gap = (next.start_time_ms - fight.end_time_ms) / 1000
  return gap > 0 && gap <= 86400 ? gap : null
}

export function raidRate(pull:Pull) {
  const roster = pull.fight.friendly_players
  if (new Set(roster).size !== roster.length) return 0
  const damage = pull.tables.damage as {data?:{nextPageTimestamp?:number; entries?:{id:number}[]}}
  const rows = damage?.data?.entries
  if (damage?.data?.nextPageTimestamp != null || !Array.isArray(rows)) return 0
  const ids = rows.filter(row => pull.fight.friendly_players.includes(row?.id)).map(row => row.id)
  if (new Set(ids).size !== ids.length) return 0
  return measures(pull,pull.fight.friendly_players,false).dps ?? 0
}

export function sample(code:string, pull:Pull, refs:(Pull & {report_code:string})[]) {
  const rates = new Map<string,number>()
  for (const ref of refs) {
    if (!ref.report_code || ref.report_code === code || rates.has(ref.report_code) || !matches(pull,ref)) continue
    const rate = raidRate(ref)
    if (rate > 0) rates.set(ref.report_code,rate)
  }
  return Object.fromEntries(rates)
}
