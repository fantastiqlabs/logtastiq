import type {Attempt} from './progression.ts'

function timeline(p:Attempt) {
  if (!p.revives || !p.rosterComplete || !p.roster.length) return
  const alive = new Set(p.roster.map(m=>m.id))
  if (alive.size !== p.roster.length) return
  const down = new Map<string,number>()
  const floor = new Map<string,number>()
  const events = p.events.filter(e=>['death','revive'].includes(e.kind)).sort((a,b)=>a.at-b.at)
  let last:string|undefined
  for (let i=0; i<events.length;) {
    const at=events[i].at
    if (!Number.isFinite(at) || at<0 || at>p.duration) return
    const seen=new Set<string>()
    // Apply a whole timestamp before deciding whether anyone stood alone.
    while (events[i]?.at===at) {
      const {id,kind}=events[i++]
      if (seen.has(id)) return
      seen.add(id)
      if (kind==='death') {
        if (!alive.delete(id)) return
        down.set(id,at)
      } else {
        const since=down.get(id)
        if (since===undefined) return
        floor.set(id,(floor.get(id)??0)+at-since)
        down.delete(id)
        alive.add(id)
      }
    }
    if (alive.size) last=alive.size===1 ? [...alive][0] : undefined
  }
  for (const [id,since] of down) floor.set(id,(floor.get(id)??0)+p.duration-since)
  return {floor,last:p.kill || p.roster.length<2 ? undefined : last,standing:alive.size===1}
}

export function legends(pulls:Attempt[]) {
  const causes=new Map<string,Map<string,Set<number>>>()
  const counts=new Map<string,number>()
  const floor=new Map<string,{id:string;ms:number;pulls:number;first:number}>()
  const survivors:{id:string;pull:number;standing:boolean}[]=[]
  let complete=0
  for (const p of pulls) {
    if (p.kill==null || !Number.isFinite(p.duration) || p.duration<=0) continue
    const seen=new Set<string>()
    for (const e of p.events) {
      const name=e.ability?.trim()
      if (e.kind!=='death'||!name||/^(unknown\b|ability\s*#?\d+$)/i.test(name) ||
          !p.roster.some(m=>m.id===e.id)||!(e.at>=0&&e.at<=p.duration)) continue
      const key=JSON.stringify([e.id,name])
      const moment=e.id+'@'+e.at
      if (seen.has(moment)) continue
      seen.add(moment)
      const abilities=causes.get(e.id)??new Map<string,Set<number>>()
      const ids=abilities.get(name)??new Set<number>()
      ids.add(p.id)
      abilities.set(name,ids)
      causes.set(e.id,abilities)
      counts.set(key,(counts.get(key)??0)+1)
    }
    const result=timeline(p)
    if (!result) continue
    complete++
    for (const m of p.roster) {
      const ms=result.floor.get(m.id)??0
      const row=floor.get(m.id)??{id:m.id,ms:0,pulls:0,first:p.id}
      if (!row.ms && ms) row.first=p.id
      row.ms+=ms
      row.pulls++
      floor.set(m.id,row)
    }
    if (result.last) survivors.push({id:result.last,pull:p.id,standing:result.standing})
  }
  const nemesis=[...causes].flatMap(([id,abilities])=>{
    const rows=[...abilities].map(([name,ids])=>({id,name,pulls:ids.size,first:[...ids][0],
      count:counts.get(JSON.stringify([id,name]))!}))
    const best=Math.max(...rows.map(r=>r.count))
    return rows.filter(r=>r.count===best)
  }).sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name))
  return {complete,nemesis,survivors,floor:[...floor.values()].filter(r=>r.ms).sort((a,b)=>b.ms-a.ms)}
}
