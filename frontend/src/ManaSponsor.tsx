import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {LogLink} from './LogLink'
import {manaRecipients,type Application} from './manaSponsor'
import {stamp,type Attempt} from './progression'

type Props = {
  site:string; code:string; updated:number; pulls:Attempt[]
  alias:(id:string)=>string; named:boolean
}

export function ManaSponsor({site,code,updated,pulls,alias,named}:Props) {
  const [open,setOpen]=useState(false)
  const query=useQuery({
    queryKey:['mana-sponsor',site,code,updated],enabled:open,retry:false,staleTime:60000,
    queryFn:async({signal}):Promise<Application[]>=>{
      const response=await fetch('/api/reports/'+code+'/mana-sponsor?site='+site,{signal})
      if(!response.ok)throw Error('Buffs unavailable')
      const data=await response.json()
      if(!Array.isArray(data.applications))throw Error('Missing applications')
      return data.applications
    }
  })
  const rows=manaRecipients(pulls,query.data??[])
  const leaders=rows.filter(row=>row.events.length===rows[0].events.length)
  return <details onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Mana Sponsor · External Innervates</summary>
    <p>Only applications between two players on the pull roster count. Refreshes are excluded. Times start at pull 0:00.</p>
    {query.isError?<p>Verified buff history unavailable. <button onClick={()=>query.refetch()}>Retry buffs</button></p>:
      !query.data?<p>Reading buffs…</p>:!rows.length?<p>No verified external Innervates in these pulls.</p>:<>
        <p>Most received · <strong>{leaders.map(row=>alias(row.id)).join(' · ')}</strong> ({rows[0].events.length}{leaders.length>1?' each':''})</p>
        <div className="review-scroll"><table>
          <thead><tr><th>Recipient</th><th>Innervates</th><th>Sources</th></tr></thead>
          <tbody>{rows.map(({id,events})=><tr key={id}>
            <td>{alias(id)}</td><td>{events.length}</td>
            <td><details><summary>{[...new Set(events.map(e=>e.source))].map(alias).join(' · ')}</summary>
              {events.map(({source,fight,at})=><div key={[source,fight,at].join('-')}>
                {alias(source)} · #{fight} · {stamp(at)}{' '}
                {named&&<LogLink site={site} code={code} fight={fight} tab="buffs" label="View buffs"/>}
              </div>)}
            </details></td>
          </tr>)}</tbody>
        </table></div>
      </>}
  </details>
}
