import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {LogLink} from './LogLink'
import {stamp} from './progression'

type Targeted = {
  id:number
  activeMs:number
  damage:number|null
  windows:{boss:string;start:number;end:number}[]
}
type Props={code:string;site:string;fight:number;start:number;duration:number;players:{id:number;name:string}[]}

const number=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:1})
const time=(ms:number)=>stamp(ms)+'.'+String(Math.floor(ms%1000)).padStart(3,'0')

export function BossTargets({code,site,fight,start,duration,players}:Props) {
  const [open,setOpen]=useState(false)
  const {data,isError,refetch}=useQuery<Targeted[]>({
    queryKey:['bossTargets',site,code,fight,duration],
    enabled:open,staleTime:60000,retry:false,
    queryFn:async({signal})=>{
      const res=await fetch('/api/reports/'+code+'/fights/'+fight+'/boss-targets?site='+site,{signal})
      if(!res.ok)throw Error('Targeting unavailable')
      return res.json()
    }
  })
  const name=(id:number)=>players.find(p=>p.id===id)?.name??'Player #'+id
  const timeline=data?.flatMap(p=>p.windows.map(w=>({...w,id:p.id}))).sort((a,b)=>a.start-b.start)
  return <details className="goal-step boss-targets" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Boss targets and swaps</summary>
    {open&&(isError?<button onClick={()=>refetch()}>Retry boss targeting</button>:
      !data?<p role="status">Loading targeting intervals…</p>:
      !data.length?<p>No confirmed boss targets in the Warcraft Logs Threat table for this pull.</p>:<>
        <p>Includes every player targeted by a boss, even briefly. The Threat table records targeting intervals. It does not establish assignments or numerical threat.</p>
        <div className="review-scroll"><table><thead><tr>
          <th>Player</th><th>Targeted (s)</th><th>Share of pull</th><th>Damage taken</th><th>Damage / targeted s</th>
        </tr></thead><tbody>{data.map(p=><tr key={p.id}>
          <td>{name(p.id)}</td><td>{(p.activeMs/1000).toFixed(3)}</td>
          <td>{duration>0?number(100*p.activeMs/duration)+'%':'—'}</td>
          <td>{p.damage===null?'—':number(p.damage)}</td>
          <td>{p.damage===null?'—':number(1000*p.damage/p.activeMs)}</td>
        </tr>)}</tbody></table></div>
        <p>Counts incoming damage from all sources only while targeted. Overlapping intervals count once. A dash means damage evidence is incomplete.</p>
        <h4>Target timeline</h4>
        <div className="review-scroll"><table><thead><tr><th>From</th><th>Until</th><th>Boss</th><th>Target</th><th>Evidence</th></tr></thead>
          <tbody>{timeline?.map((w,i)=><tr key={i}>
            <td>{time(w.start)}</td><td>{time(w.end)}</td><td>{w.boss}</td><td>{name(w.id)}</td>
            <td><LogLink code={code} site={site} fight={fight} tab="damage-taken" label="Warcraft Logs" source={w.id} atMs={start+w.start}/></td>
          </tr>)}</tbody>
        </table></div>
      </>)}
  </details>
}
