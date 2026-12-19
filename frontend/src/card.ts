import type {Attempt} from './progression'
import type {EventRow,Player} from './coverage'
import type {Profile} from './coaching'
import {opportunities} from './rotation.ts'

export function survivalTrend(pulls:Attempt[],fight:number,id:string) {
  const focus=pulls.find(p=>p.id===fight)
  const rows=pulls.filter(p=>focus && p.boss===focus.boss && p.difficulty===focus.difficulty && p.kill!==null &&
    p.roster.some(m=>m.id===id)).map(p=>({id:p.id,death:p.events.find(e=>e.kind==='death'&&e.id===id)}))
  let best=0,streak=0
  for(const p of rows){
    streak=p.death?0:streak+1
    best=Math.max(best,streak)
  }
  return {rows,best,streak,clean:rows.filter(p=>!p.death).length}
}

export function similarPlayers(pull:Attempt|undefined,player:Player,profiles:Profile[]) {
  const ids=pull?.roster??[]
  const subject=ids.find(m=>m.id===player.id)
  const gear=(id:string)=>profiles.find(p=>String(p.id)===id)?.averageItemLevel
  const level=gear(player.id)
  if(!level||!subject||!subject.role||!subject.job||[subject.role,subject.job].includes('Unknown'))return []
  return ids.filter(m=>m.id!==subject.id&&m.job===subject.job&&m.role===subject.role&&!!gear(m.id)&&Math.abs(gear(m.id)!-level)<=5)
}

export function activity(events:EventRow[],id:string,duration:number) {
  const bins=Array.from({length:Math.floor(duration/5000)},(_,i)=>({at:i*5000,casts:0}))
  for(const [at,k,source,,,name] of events) {
    if(source!==id||k!=='cast'||at<0||!Number.isFinite(at)||at>=bins.length*5000||/^(melee|attack|auto shot|shoot|auto attack)$/i.test(name))continue
    bins[Math.floor(at/5000)].casts++
  }
  return {active:bins.filter(b=>b.casts).length,total:bins.length,empty:bins.filter(b=>!b.casts)}
}

export function avoidance(hits:[number,string,string,number][],ability:string,id:string) {
  const windows=new Set<number>(),taken=new Set<number>()
  for(const [sec,target,name] of hits)if(name===ability){
    const bin=Math.floor(sec/3)*3
    windows.add(bin)
    if(target===id)taken.add(bin)
  }
  return {total:windows.size,clean:windows.size-taken.size,taken:[...taken].sort((a,b)=>a-b)}
}

export function cooldownScore(times:number[],duration:number,seconds:number,reset:boolean){
  if(reset||!times.length||!Number.isFinite(seconds)||seconds<1)return null
  const ordered=[...times].sort((a,b)=>a-b)
  const result=opportunities(ordered,ordered[0],duration,seconds*1000)
  return result&&!result.conflicts&&result.possible?result:null
}

export function rate(n:number,d:number){
  return Number.isFinite(n)&&n>=0&&d>0&&Number.isFinite(d)?Math.min(100,Math.round(100*n/d)):null
}

// Use explicit percentage fields or measured milliseconds, never infer units from magnitude.
export function measuredUptime(record:Record<string,unknown>,durationMs:number) {
  const active=record.totalUptime ?? record.activeTime
  if(typeof active==='number' && Number.isFinite(active) && Number.isFinite(durationMs) && durationMs>0)
    return active>=0 && active<=durationMs ? active*100/durationMs : null
  const raw=record.uptimePercent ?? record.percent ?? record.percentage ?? record.uptime
  const n=typeof raw==='string' && /^\d+(\.\d+)?%$/.test(raw) ? Number(raw.slice(0,-1)) :
    typeof raw==='number' && (record.uptimePercent??record.percent??record.percentage)!=null ? raw : null
  return n!=null && n>=0 && n<=100 ? n : null
}
