import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import type {ProfilePull, Reference} from './deficits'
import {raidRate, resetGap, sample} from './scenario'

type Props = {
  code:string
  pull:ProfilePull
  fights:ProfilePull['fight'][]
  refs:Reference[]
  pct:number
  setPct:(pct:number)=>void
}
type Estimate = {
  combat:null | {target_dps:number; gain_dps:number; saved_seconds:number; low:number; high:number; count:number}
  reset_saved_seconds:number|null
}
const number = (n:number) => n.toLocaleString(undefined,{maximumFractionDigits:1})

export default function WhatIf({code,pull,fights,refs,pct,setPct}:Props) {
  const [open,setOpen] = useState(false)
  const [target,setTarget] = useState('')
  const gap = resetGap(pull.fight,fights)
  const rate = raidRate(pull)
  const seconds = pull.fight.duration_ms / 1000
  const references = sample(code,pull,refs)
  const validTarget = gap !== null && target !== '' && Number(target) >= 0 && Number(target) < gap
  const ready = pull.fight.kill === true && rate > 0 && seconds > 0 && Object.keys(references).length >= 3
  const body = {baseline_dps:rate, duration_seconds:seconds, references, percentile:pct,
    reset_seconds:gap, reset_target:validTarget ? Number(target) : null}
  const result = useQuery<Estimate>({
    queryKey:['what-if',body], enabled:open && (ready || validTarget), retry:false,
    queryFn:async ({signal})=>{
      const response = await fetch('/api/reports/what-if',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal
      })
      if (!response.ok) throw new Error('Estimate unavailable')
      return response.json()
    }
  })
  const combat = result.data?.combat
  return <details className="review" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>What-if simulator · {pull.fight.name}</summary>
    {pull.fight.kill === true ? <>
      <div className="review-controls">
        <label>Raid DPS percentile <select value={pct} onChange={e=>setPct(Number(e.target.value))}>
          {[50,65,75,80,90,95].map(n=><option key={n} value={n}>P{n}</option>)}
        </select></label>
        <span>Logged baseline · {rate > 0 ? number(rate)+' DPS' : 'DPS unavailable'} over {number(seconds)} s</span>
      </div>
      {!ready && <p>Needs positive damage and duration plus three other matched kill reports. Found {Object.keys(references).length}.</p>}
      {combat && <div aria-live="polite">
        <p>P{pct} · <strong>{number(combat.target_dps)} DPS</strong> across {combat.count} reports
          {' '}({number(combat.low)}–{number(combat.high)} DPS observed).</p>
        {combat.gain_dps > 0 ? <p><strong>+{number(combat.gain_dps)} raid DPS</strong> · Estimated fight {number(seconds-combat.saved_seconds)} s
          {' '}· <strong>{(combat.saved_seconds/60).toFixed(2)} combat minutes saved</strong></p>
          : <p>Already at or above this target. No estimated savings.</p>}
      </div>}
      <p>Assumes the same total logged roster damage at a steady rate. Missing damage rows, raid size, adds and fixed phases can skew the estimate. Each report counts once.</p>
    </> : <>
      <p>Kill time unavailable for this pull.</p>
      {gap === null ? <p>No verified gap from a wipe to the next attempt on this difficulty.</p> : <>
        <div className="review-controls">
          <label>Reset target (seconds) <input className="reset-target" type="number" step="any" min="0" max={gap} value={target} onChange={e=>setTarget(e.target.value)}/></label>
          <span>Observed gap · {number(gap)} s</span>
        </div>
        <p aria-live="polite">{!validTarget ? 'Enter a shorter nonnegative reset time.' :
          result.data?.reset_saved_seconds != null && <strong>{(result.data.reset_saved_seconds/60).toFixed(2)} minutes saved outside combat</strong>}</p>
        <p>This single gap may include planned breaks. Only model time the raid could recover.</p>
      </>}
    </>}
    {result.isFetching && <p>Calculating…</p>}
    {result.isError && <p role="alert">Estimate unavailable. <button onClick={()=>result.refetch()}>Retry</button></p>}
    <p>Scenarios replace each other. Early deaths and debuff gaps have no verified independent damage value, so no extra gain is added.</p>
  </details>
}
