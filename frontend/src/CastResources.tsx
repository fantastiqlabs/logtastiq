import type { Review } from './coverage'
import type { ProfilePull } from './deficits'
import { planScope, provider, readPlans } from './planner'
import type { RageReplay } from './warrior'
import type { ComboReplay } from './rogue'
import { useQuery } from '@tanstack/react-query'


export type Props = { share?:number; shares:number[]; data:Review; id:string; fight:ProfilePull['fight']; site:string; code:string }

function assignments({data,id,fight,site}:Props) {
  try {
    const scope = planScope(site,fight.name,fight.difficulty)
    return readPlans(localStorage.getItem(scope)).filter(p =>
      [p.primary,p.backup].some(name => provider(data.players,name) === id))
  } catch {
    return null
  }
}

export function useCastResources({site,code,fight:{fight_id:pull,duration_ms:duration}}:Props) {
  return useQuery({queryKey:['replay',site,code,pull,duration],retry:false,staleTime:60000,
    queryFn:async({signal}):Promise<RageReplay & ComboReplay> => {
      const res = await fetch('/api/reports/'+code+'/fights/'+pull+'/class-review?replay=true&site='+site,{signal})
      if (!res.ok) throw Error('Replay unavailable')
      return res.json()
    }})
}

export function SavedAssignments(props:Props) {
  const {data,id} = props
  const plans = assignments(props)
  return <>
    <h4>Saved assignments</h4>
    {plans?.length ? plans.map((p,i) => <p key={i}>{p.primary === data.players.find(a => a.id === id)?.name ? 'Primary' : 'Backup'} · {p.spell || p.job} · {p.targets.join(', ') || 'Any target'} · {p.phase} {p.from}s–{p.until === null ? 'end' : p.until+'s'}</p>)
      : <p>{plans ? 'No saved assignment uniquely matches this player.' : 'Saved assignments unavailable.'}</p>}
  </>
}
