export type Pull={
  fight:{friendly_players:number[];fight_id:number;encounter_id:number;name:string;difficulty:number|null;duration_ms:number;kill:boolean|null}
  tables:Record<string,unknown>;events:Record<string,unknown>
}
export type Member={ammo?:string|null;consumables?:string[];averageItemLevel?:number|null;id:number;name:string;subType:string|null;specName:string|null;gear:Record<string,unknown>[]}
type Entry={id:number;total:number;overheal?:number}
const valid=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0
export function average(values:(number|null)[]){
  const data=values.filter(valid)
  return {n:data.length,value:data.length?data.reduce((a,b)=>a+b,0)/data.length:null}
}
export function healingCoverage(p:Pull,ids:number[]){
  const table=p.tables.healing as {data?:{entries?:Entry[]}}|null
  const all=table?.data?.entries
  const rows=Array.isArray(all)?all.filter(row=>ids.includes(row?.id)):[]
  return {total:rows.length,known:rows.filter(r=>valid(r.total)&&valid(r.overheal))}
}
export function measures(p:Pull,ids:number[],personal:boolean){
  const time=p.fight.duration_ms/1000
  function entries(key:string){
    const table=p.tables[key] as {data?:{entries?:Entry[]}}|null
    const rows=table?.data?.entries
    return Array.isArray(rows)?rows.filter(row=>ids.includes(row?.id)):[]
  }
  function rate(key:string){
    const rows=entries(key)
    if(!valid(time)||!time||!rows.length||!rows.every(r=>valid(r.total)))return null
    return rows.reduce((n,r)=>n+r.total,0)/time/(personal?rows.length:1)
  }
  function count(key:string){
    const block=p.events[key] as {data?:Record<string,unknown>[];nextPageTimestamp?:number}|null
    const field=key==='deaths'?'targetID':'sourceID'
    if(!ids.length||block?.nextPageTimestamp!=null||!Array.isArray(block?.data)||block.data.some(e=>e==null))return null
    return block.data.filter(e=>ids.includes(Number(e[field]))).length/(personal?ids.length:1)
  }
  const heals=healingCoverage(p,ids).known
  const excess=heals.reduce((s,r)=>s+(r.overheal??0),0)
  const raw=excess+heals.reduce((s,r)=>s+r.total,0)
  return {
    dps:rate('damage'),taken:rate('damage_taken'),speed:p.fight.kill&&time>0?time:null,
    overheal:raw>0?100*excess/raw:null,
    hps:rate('healing'),deaths:count('deaths'),interrupts:count('interrupts'),dispels:count('dispels')
  }
}
export function matches(p:Pull,q:Pull){
  return p.fight.kill===true&&q.fight.kill===true&&p.fight.encounter_id>0&&p.fight.difficulty!=null&&Number.isFinite(q.fight.duration_ms)&&q.fight.duration_ms>0&&p.fight.encounter_id===q.fight.encounter_id&&p.fight.difficulty===q.fight.difficulty
}

export function spread(values:(number|null)[],percentile:number,lower=false){
  const data=values.filter(valid).sort((a,b)=>a-b)
  if(data.length<3)return null
  function quantile(p:number){
    const index=(data.length-1)*p/100
    const left=Math.floor(index)
    return data[left]+(data[Math.ceil(index)]-data[left])*(index-left)
  }
  return {min:data[0],q1:quantile(25),median:quantile(50),q3:quantile(75),max:data[data.length-1],
    goal:quantile(lower?100-percentile:percentile)}
}
export function requiredDps(rate:number|null,seconds:number|null,goal:number|null){
  return rate!==null&&seconds&&goal&&goal>0?rate*seconds/goal:null
}
