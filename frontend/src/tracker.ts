import type { EventRow, Player } from './coverage.ts'
import { provider, type Plan } from './planner.ts'

const kinds = new Set(['apply','refresh','interrupt','dispel','started','completed','immune','death'])

export function trackerRequest(plans:Plan[], players:Player[], events:EventRow[], duration:number) {
  const roster = new Map(players.map((p,i) => [p.id,i]))
  const player = (name:string) => roster.get(provider(players,name) ?? '') ?? null
  const labels = new Map<string,number>()
  function index(label:string) {
    if (!labels.has(label)) labels.set(label,labels.size)
    return labels.get(label)!
  }
  const entries = plans.filter(p => ['Debuff','Interrupt','Dispel'].includes(p.job))
    .flatMap(plan => (plan.targets.length ? plan.targets : ['']).map(target => ({plan,target})))
  const duties = entries.map(({plan,target}) => ({
    job:plan.job, primary:player(plan.primary), backup:player(plan.backup),
    unresolved_backup:!!plan.backup && player(plan.backup)===null,
    target:target ? index(target) : null,
    spells:plan.spell.split('|').map(s=>s.trim()).filter(Boolean).map(index),
    start:Math.round(plan.from*1000), end:Math.min(duration,(plan.until ?? Infinity)*1000),
  }))
  const wanted = new Set(duties.flatMap(d=>d.spells))
  const rows = events.filter(e => kinds.has(e[1]) && (e[1]==='death' ||
    (wanted.has(labels.get(e[5]) ?? -1) && e[3] && !['None','nil','0'].includes(e[3])
      && e[4] && !['?','Unknown','nil'].includes(e[4]))))
  const encoded = rows.map(([at,kind,source,target,name,spell]) =>
    [at,kind,roster.get(kind==='death'?target:source) ?? null,index(name),index(spell)])
  return {entries,rows,payload:{duties,events:encoded}}
}
