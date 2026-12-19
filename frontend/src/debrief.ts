import type { summarize } from './recap'
import { firstDeathReview } from './doctor.ts'
import { readPlans } from './planner.ts'

type Selection = ReturnType<typeof summarize>
const safe = (name:string) => Array.from(name.replace(/[^\p{L}\p{N} '-]/gu,' ')).slice(0,18).join('')

export function snapshot(data:Selection, code:string, site:string) {
  return {
    code, site, pulls:data.rows.length, kills:data.kills, wipes:data.wipes,
    bosses:data.rows.slice(-5).map(({p})=>(Array.from(p.boss).slice(0,23).join(''))+' '+(p.kill===true?'kill':p.kill===false?'wipe':'unknown')),
    priorities:data.priorities.map(bucket=>({
      ability:Array.from(bucket[0].ability).slice(0,32).join(''), count:bucket.length,
      fight:bucket[0].pull.id, seconds:Math.floor(bucket[0].at/1000),
    })),
  }
}

export function localNotes(data:Selection, site:string, names:boolean, read:(key:string)=>string|null) {
  const notes:string[] = []
  const seen = new Set<string>()
  const plans:string[] = []
  const focus = data.priorities.map(bucket=>bucket[0].pull)
  for (const p of [...focus,...data.rows.slice().reverse().map(row=>row.p)]) {
    const key = JSON.stringify(['logtastiq-plan-v1',site,p.boss,p.difficulty])
    if (seen.has(key) || p.difficulty == null) continue
    seen.add(key)
    try {
      for (const plan of readPlans(read(key))) {
        plans.push('#'+p.id+' '+plan.job+' from '+plan.from+'s'+
          (names?' · '+safe(plan.spell)+' · '+safe(plan.primary):''))
        if (plans.length===3) break
      }
    } catch { /* Storage may be inaccessible or contain an older plan. */ }
    if (plans.length===3) break
  }
  const pull = focus[0]
  if (pull) {
    const death = pull.events.filter(e=>e.kind==='death' && e.at>=0 && e.at<=pull.duration &&
      pull.roster.some(m=>m.id===e.id)).sort((a,b)=>a.at-b.at)[0]
    if (death) notes.push('Raid Doctor · #'+pull.id+' · '+firstDeathReview(death.at/1000))
    if (names) notes.push('Priority examples · '+data.priorities.map(([h])=>safe(h.member.name)).join(', '))
  }
  notes.push(plans.length?'Saved assignments to confirm · up to 3\n'+plans.join('\n'):'Assignments unavailable. Confirm roles with the raid lead.')
  return notes.join('\n')
}
