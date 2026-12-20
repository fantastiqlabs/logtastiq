import { useQuery } from '@tanstack/react-query'
import { time, type EventRow, type Sample } from './coverage'
import type { Plan } from './planner'
import { trackerRequest } from './tracker'

const categories = {
  primary:'Primary', backup:'Backup', conflict:'Possible conflict', death:'Death',
  immune:'Immune', opportunity:'Enemy cast',
}
type Category = keyof typeof categories
type Evidence = Record<Category,number[]>

export function AssignmentTracker({plans,sample,events}:{plans:Plan[];sample:Sample;events:EventRow[]}) {
  const {players} = sample.data
  const {entries,rows,payload} = trackerRequest(plans,players,events,sample.duration)
  const result = useQuery<Evidence[]>({
    queryKey:['assignment-tracker',payload], enabled:!!entries.length, retry:false,
    refetchOnWindowFocus:false,
    queryFn:async ({signal}) => {
      const response = await fetch('/api/reports/assignments',{
        method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),
      })
      if (!response.ok) throw Error('Assignment check unavailable')
      return response.json()
    },
  })
  if (!entries.length) return <p>Add an Interrupt, Dispel or Debuff assignment (including curses) to check this pull.</p>
  if (result.isError) return <p role="alert">Assignment evidence unavailable. <button onClick={()=>result.refetch()}>Retry</button></p>
  if (!result.data) return <p>Checking assignments…</p>
  return <div className="review-scroll">
    <p>Success confirms at least one matching event in the window. Possible conflicts show other players covering the same duty. Check handoffs and same-name targets. Death and immunity evidence may be incomplete. Missing events never establish fault.</p>
    <table><thead><tr><th>Duty and target</th><th>Window</th><th>Result</th><th>Recorded evidence</th></tr></thead>
      <tbody>{result.data.map((record,i)=>{
        const {plan,target} = entries[i]
        const duty = payload.duties[i]
        const success = record.primary.length + record.backup.length
        const evidence = (Object.keys(categories) as Category[]).flatMap(key=>record[key].map(n=>({key,row:rows[n]})))
          .sort((a,b)=>a.row[0]-b.row[0])
        return <tr key={i}>
          <td>{plan.job} · {plan.spell} → {target||'Any target'}<br/>{plan.primary}{plan.backup && ' / '+plan.backup}</td>
          <td>{duty.end<=duty.start?'Outside pull':time(duty.start)+'–'+time(duty.end)} {plan.phase}</td>
          <td>{success?'Successful events · '+success:'Unverified'}
            {!!record.conflict.length && <div>Possible conflict · {record.conflict.length}</div>}
            {!success && !record.conflict.length && !record.opportunity.length && <div>Opportunity evidence missing</div>}
            {duty.primary===null && <div>Primary absent or ambiguous</div>}
            {plan.backup && duty.backup===null && <div>Backup absent or ambiguous</div>}
          </td>
          <td>{evidence.length?<details><summary>Show evidence · {evidence.length}</summary>
            {evidence.map(({key,row},j)=><div key={j}>{time(row[0])} · {categories[key]} · {key==='death'?row[4]:
              (players.find(p=>p.id===row[2])?.name || row[1])+' → '+row[4]+' · '+row[5]}</div>)}
          </details>:'No matching events'}</td>
        </tr>
      })}</tbody>
    </table>
  </div>
}
