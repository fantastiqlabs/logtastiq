import {useEffect,useRef,useState} from 'react'
import {homework} from './homework'
import {jump} from './Workspace'

export type Preparation = Pick<Parameters<typeof homework>[0],'boss'|'encounter'|'job'|'role'|'gear'> & {
  code:string; onOpen?:()=>void
}

function Check({item,storageKey}:{item:string;storageKey:string}) {
  const [done,setDone]=useState(()=>{
    try { return sessionStorage.getItem(storageKey)==='1' } catch { return false }
  })
  return <label><input type="checkbox" checked={done} onChange={e=>{
    const checked=e.target.checked
    setDone(checked)
    try {
      if (checked) sessionStorage.setItem(storageKey,'1')
      else sessionStorage.removeItem(storageKey)
    } catch { /* Keep the checkbox usable when browser storage is disabled. */ }
  }}/>{item}</label>
}

export function BossHomework(props:Preparation & Parameters<typeof homework>[0]) {
  const {code,fight,id,boss,job,role,onOpen}=props
  const {observed,advice}=homework(props)
  const panel=useRef<HTMLDetailsElement>(null)
  useEffect(()=>{
    if (!onOpen) return
    const frame=requestAnimationFrame(()=>{
      if (panel.current) jump('.boss-homework')
      onOpen()
    })
    return ()=>cancelAnimationFrame(frame)
  },[onOpen])
  function check(item:string) {
    const key=JSON.stringify(['homework-v1',code,fight,id,boss,job,role,item])
    return <Check key={key} storageKey={key} item={item}/>
  }
  return <details className="boss-homework" ref={panel}>
    <summary>Boss Homework · {boss}</summary>
    <p>Check off items as you review them. Progress stays in this tab for this pull and player.</p>
    <div className="coach-grid">
      <section><h4>Observed Findings</h4>
        {observed.length?observed.map(check):<p>No specific findings in the available evidence.</p>}
        <small>Deaths use the last three matching pulls. Casts and gear use this pull. Movement, channels or deaths can explain gaps.</small>
      </section>
      <section><h4>Encounter Guide Suggestions</h4>
        <p>{job} · {role} · Adjust class and role under Review and prepare.</p>
        {advice.map(check)}
      </section>
    </div>
  </details>
}
