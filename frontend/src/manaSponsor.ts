import type {Attempt} from './progression'

export type Application = {fight:number; at:number; source:string; target:string}

export function manaRecipients(pulls:Attempt[], applications:Application[]) {
  const fights=new Set(pulls.map(p=>p.id))
  const recipients=new Map<string,Application[]>()
  for(const event of applications){
    if(!fights.has(event.fight))continue
    const rows=recipients.get(event.target)??[]
    rows.push(event)
    recipients.set(event.target,rows)
  }
  return [...recipients].map(([id,events])=>({id,events}))
    .sort((a,b)=>b.events.length-a.events.length || a.id.localeCompare(b.id))
}
