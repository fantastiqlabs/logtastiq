export type Member = { id:string; name:string; job:string; role:string }
export type Moment = { id:string; at:number; kind:string; ability:string }
export type Attempt = {
  id:number; boss:string; difficulty?:number; duration:number; kill:boolean|null; hp?:number|null
  rosterComplete?:boolean; roster:Member[]; events:Moment[]; phases:{at:number;phase:string}[]; revives:boolean
}
export type Filters = { job:string; role:string; phase:string }
export const stamp = (ms:number) => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2,'0')

export function viewPull(p:Attempt, filters:Filters, cutoff = p.duration) {
  const phases = p.phases.map((s,i) => ({...s, key:s.phase + '.' + (1+p.phases.slice(0,i).filter(x => x.phase === s.phase).length)}))
  const index = phases.findIndex(s => s.key === filters.phase)
  if (filters.phase && index < 0) return null
  const start = index < 0 ? 0 : phases[index].at
  const boundary = index < 0 ? undefined : phases[index+1]?.at
  const end = Math.min(cutoff, boundary ?? p.duration, p.duration)
  if (end <= start) return null
  const roster = p.roster.filter(m => (!filters.job || m.job === filters.job) && (!filters.role || m.role === filters.role))
  const people = new Map(roster.map(m => [m.id,m]))
  const deaths = p.events.filter(e => e.kind === 'death' && people.has(e.id))
  const active = deaths.filter(e => e.at >= start && e.at <= end && e.at !== boundary)
  const alive = (at:number) => {
    const down = new Set<string>()
    for (const e of p.events) {
      if ((at === boundary ? e.at >= at : e.at > at) || !people.has(e.id)) continue
      if (e.kind === 'death') down.add(e.id)
      if (e.kind === 'revive') down.delete(e.id)
    }
    return people.size ? roster.length - down.size : null
  }
  return { p, start, end, people, phases, deaths:active, alive, length:end-start,
    excluded:deaths.filter(d => d.at > cutoff).length }
}
export type Slice = NonNullable<ReturnType<typeof viewPull>>

export function bestWipe(pulls:Slice[]) {
  return pulls.filter(x => x.p.kill === false).sort((a,b) =>
    (a.p.hp ?? Infinity) - (b.p.hp ?? Infinity) || b.p.duration - a.p.duration)[0]
}

export function rates(pulls:Slice[]) {
  const map = new Map<string,{ member:Member; ability:string; hits:Slice[]; eligible:number }>()
  for (const pull of pulls) {
    if (pull.p.kill == null) continue
    for (const death of pull.deaths) {
      const key = JSON.stringify([death.id,death.ability])
      if (!map.has(key)) map.set(key,{ member:pull.people.get(death.id)!, ability:death.ability, hits:[],
        eligible:pulls.filter(x => x.p.kill != null && x.people.has(death.id)).length })
      const hits = map.get(key)!.hits
      if (!hits.includes(pull)) hits.push(pull)
    }
  }
  return [...map.values()].sort((a,b) => b.hits.length - a.hits.length)
}

export function compareNights(current:Slice[], prior:Slice[]) {
  const members = (pulls:Slice[]) => [...new Map(pulls.flatMap(x => [...x.people])).values()]
  const now = members(current), then = members(prior)
  const same = (a:Member,b:Member) => a.name.toLowerCase() === b.name.toLowerCase() && a.job === b.job && a.job !== 'Unknown'
  const byPlayer = (pulls:Slice[], m:Member) => {
    const eligible = pulls.filter(x => x.p.kill != null && x.people.has(m.id))
    const hits = eligible.filter(x => x.deaths.some(d => d.id === m.id))
    return {hits, total:eligible.length, fraction:hits.length / eligible.length}
  }
  return now.flatMap(m => {
    const matches = then.filter(other => same(m,other))
    if (matches.length !== 1 || now.filter(other => same(m,other)).length !== 1) return []
    const before = byPlayer(prior,matches[0]), after = byPlayer(current,m)
    return before.total && after.total ? [{member:m, before, after}] : []
  })
}

export function wipeLimit(p:Attempt, threshold:number, manual?:number) {
  if (p.kill!==false || manual!==undefined || !threshold) return p.kill===false ? manual : undefined
  const roster = new Set(p.roster.map(m=>m.id))
  const deaths = p.events.filter(e=>e.kind==='death' && roster.has(e.id)).sort((a,b)=>a.at-b.at)
  return deaths[threshold-1]?.at
}
