import { Play, Pause, RotateCcw } from 'lucide-react'
import {useState,useEffect} from 'react'
import {stamp} from './progression'

export function useClock(start:number,duration:number) {
  const [at,setAt]=useState(start)
  const [playing,setPlaying]=useState(false)
  const [speed,setSpeed]=useState(1)
  useEffect(()=>{
    if(!playing) return
    const timer=setInterval(()=>setAt(t=>Math.min(duration,t+speed*200)),200)
    return ()=>clearInterval(timer)
  },[playing,speed,duration])
  useEffect(()=>{if(at>=duration) setPlaying(false)},[at,duration])
  const seek=(t:number)=>{setPlaying(false);setAt(Math.max(0,Math.min(duration,t)))}
  return {at,setAt,playing,setPlaying,speed,setSpeed,seek,duration}
}

export function Transport({at,setAt,playing,setPlaying,speed,setSpeed,seek,duration}:ReturnType<typeof useClock>) {
  return <>
      <div className="transport">
        <button onClick={()=>{if(at>=duration)setAt(0);setPlaying(!playing)}}>{playing?<Pause size={16}/>:<Play size={16}/>}{playing?'Pause':'Play'}</button>
        <button aria-label="Restart" onClick={()=>seek(0)}><RotateCcw size={16}/></button>
        <strong>{stamp(at)} / {stamp(duration)}</strong>
        <select aria-label="Replay speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>
          {[.5,1,2,4,8].map(v=><option key={v} value={v}>{v}×</option>)}</select>
      </div>
      <input aria-label="Replay position" type="range" min={0} max={duration} step="any" value={at} onChange={e=>seek(+e.target.value)} />
  </>
}

export function Track({bins,label,bucket,seek}:{bins:number[];label:string;bucket:number;seek:(t:number)=>void}) {
  const peak=Math.max(...bins)
  if(!peak) return <p>{label} · no recorded values</p>
  const t=bins.indexOf(peak)*3000
  return <div className="practice-track"><strong>{label} · {bins[bucket].toLocaleString()}</strong>
    <button onClick={()=>seek(t)}>Peak {peak.toLocaleString()} · {stamp(t)}</button>
    <div className="practice-bars" aria-hidden="true">{bins.map((v,i)=><i key={i} className={i===bucket?'current':''} style={{height:Math.max(3,100*v/peak)+'%'}}/>)}</div>
  </div>
}
