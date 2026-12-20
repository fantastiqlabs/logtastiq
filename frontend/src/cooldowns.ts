import type {Buff, Playback} from './support'

type Window = {target:string;start:number;end:number;buffs:Buff[]}

export function overlaps(intervals:Buff[], duration:number) {
  const groups = new Map<string, Buff[]>()
  for (const buff of intervals) {
    if (!buff?.target || !buff.name || !Number.isInteger(buff.spell) || buff.spell <= 0 ||
        !Number.isFinite(buff.start) || !Number.isFinite(buff.end) ||
        buff.start < 0 || buff.end <= buff.start || buff.end > duration) continue
    const group = groups.get(buff.target) ?? []
    group.push(buff)
    groups.set(buff.target,group)
  }
  const rows:Window[] = []
  for (const [target,buffs] of groups) {
    // Each slice has a constant set of active spells. Different ranks count once.
    const times = [...new Set(buffs.flatMap(b=>[b.start,b.end]))].sort((a,b)=>a-b)
    for (let i=1; i<times.length; i++) {
      const start = times[i-1], end = times[i]
      const active = buffs.filter(b=>b.start<=start && b.end>=end)
      if (new Set(active.map(b=>b.name)).size < 2) continue
      let row = rows[rows.length-1]
      if (row?.target!==target || row.end!==start) {
        row = {target,start,end,buffs:[]}
        rows.push(row)
      }
      row.end = end
      for (const buff of active) {
        if (!row.buffs.some(b=>b.spell===buff.spell && b.source===buff.source &&
            b.start===buff.start && b.end===buff.end)) row.buffs.push(buff)
      }
    }
  }
  return rows.sort((a,b)=>a.start-b.start)
}

export function coordination(data:Playback,duration:number) {
  const rows = overlaps(data.support?.intervals??[],duration)
  // Concurrent overlaps on different recipients share the same replay clock.
  let total = 0, until = 0
  for (const row of rows) {
    total += Math.max(0,row.end-Math.max(until,row.start))
    until = Math.max(until,row.end)
  }
  const unknownBuffs = data.incomplete.includes('buffs') || data.support?.incompleteBuffs!==false ||
    !Array.isArray(data.support.intervals)
  const unknownDamage = data.incomplete.includes('hits') || !data.support?.spikes?.length
  return {rows,total,unknownBuffs,unknownDamage}
}
