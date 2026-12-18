type Fight = {
  difficulty?:number|null
  encounter_id: number
  name: string
  start_time_ms: number
  end_time_ms: number
  kill: boolean | null
}

export type Night = {
  code: string
  title: string
  zone: string | null
  start_time: string
  duration_ms: number
  fights: Fight[]
}

export function clock(ms: number) {
  const seconds = Math.round(ms / 1000)
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m`
  if (seconds < 60) return `${seconds}s`
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

export function efficiency(report: Night) {
  const total = Math.max(0, report.duration_ms)
  const fights = report.fights.map(f => ({
    ...f, start: Math.max(0, f.start_time_ms), end: Math.min(total, f.end_time_ms)
  })).filter(f => f.end > f.start).sort((a,b) => a.start - b.start || b.end - a.end)
  // Attribute each span once, giving boss records priority over overlapping trash.
  const changes = fights.flatMap(f => [
    { at: f.start, boss: f.encounter_id > 0, delta: 1 },
    { at: f.end, boss: f.encounter_id > 0, delta: -1 }
  ]).sort((a,b) => a.at - b.at)
  let bosses = 0, packs = 0, boss = 0, trash = 0, last = 0
  for (const change of changes) {
    if (bosses) boss += change.at - last
    else if (packs) trash += change.at - last
    if (change.boss) bosses += change.delta
    else packs += change.delta
    last = change.at
  }

  const groups = new Map<number, {name:string, wipes:number, time:number, gaps:number[]}>()
  let covered = 0
  for (const [i, f] of fights.entries()) {
    if (f.encounter_id > 0 && f.kill === false) {
      const row = groups.get(f.encounter_id) ?? {name:f.name, wipes:0, time:0, gaps:[]}
      row.wipes++
      row.time += f.end - f.start
      const next = fights[i + 1]
      if (next?.encounter_id === f.encounter_id && next.start >= f.end && covered <= f.start)
        row.gaps.push(next.start - f.end)
      groups.set(f.encounter_id, row)
    }
    covered = Math.max(covered, f.end)
  }
  const rows = [...groups.values()].sort((a,b) => b.time - a.time)
  const gaps = rows.flatMap(r => r.gaps)
  const resets = gaps.reduce((sum,g) => sum + g, 0)
  return {total, boss, trash, combat:boss+trash, downtime:total-boss-trash,
    rows, gaps, resets, average:gaps.length ? resets / gaps.length : null,
    wipes:rows.reduce((sum,r) => sum + r.time, 0),
    overlap:fights.some((f,i) => i > 0 && fights[i-1].end > f.start)}
}

export function potential(gaps: number[], targetSeconds: number) {
  return gaps.reduce((sum,g) => sum + Math.max(0, g - targetSeconds * 1000), 0)
}

// Restrict each split to the interval after the previous confirmed kill.
export function splits(night:Night){
  let start=0
  return night.fights.filter(f=>f.encounter_id>0&&f.kill===true).sort((a,b)=>a.end_time_ms-b.end_time_ms).map(f=>{
    const duration_ms=f.end_time_ms-start
    const fights=night.fights.filter(g=>g.end_time_ms>start&&g.start_time_ms<f.end_time_ms)
      .map(g=>({...g,start_time_ms:g.start_time_ms-start,end_time_ms:g.end_time_ms-start}))
    const data=efficiency({...night,fights,duration_ms})
    start=f.end_time_ms
    return {id:f.encounter_id,name:f.name,kill:f.end_time_ms-f.start_time_ms, ...data}
  })
}
