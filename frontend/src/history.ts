import type {Attempt} from './progression'
export type Metric={identity:string;spec:string;role:string;dps:number|null;hps:number|null;potion:boolean|null}
export type HistoryPull={id?:number;boss:string;difficulty:number|null;duration:number;kill:boolean;members:{name:string;job:string;died:boolean;actor?:string;causes?:string[];metric?:Metric}[]}
export type SavedNight={complete?:boolean;code:string;group:string;zone:string;date:string;combat:number;pulls:HistoryPull[]}
export const encounter=(p:HistoryPull)=>p.boss+' · '+(p.difficulty??'unspecified')
export function compact(pulls:Attempt[],metrics:Record<number,Record<string,Metric>>={}):HistoryPull[]{
  return pulls.flatMap(p=>p.kill===null?[]:[{id:p.id,boss:p.boss,difficulty:p.difficulty??null,duration:p.duration,kill:p.kill,
    members:p.roster.map(m=>({name:m.name,job:m.job,actor:m.id,metric:metrics[p.id]?.[m.id],
      causes:p.events.filter(e=>e.id===m.id&&e.kind==='death').map(e=>e.ability),
      died:p.events.some(e=>e.id===m.id&&e.kind==='death')}))}])
}
export function validNight(n:SavedNight){
  return !!n&&typeof n.code==='string'&&/^[a-zA-Z0-9]+$/.test(n.code)&&typeof n.group==='string'&&typeof n.zone==='string'&&
    Number.isFinite(Date.parse(n.date))&&Number.isFinite(n.combat)&&Array.isArray(n.pulls)&&n.pulls.every(p=>p&&
      typeof p.boss==='string'&&typeof p.kill==='boolean'&&Number.isFinite(p.duration)&&Array.isArray(p.members)&&
      p.members.every(m=>m&&typeof m.name==='string'&&typeof m.job==='string'&&typeof m.died==='boolean'&&
        (!m.causes||Array.isArray(m.causes)&&m.causes.every(c=>typeof c==='string'))&&
        (!m.metric||[m.metric.identity,m.metric.spec,m.metric.role].every(x=>typeof x==='string'&&x.length)&&
          [m.metric.dps,m.metric.hps].every(x=>x===null||Number.isFinite(x))&&
          (m.metric.potion===null||typeof m.metric.potion==='boolean'))))
}
export function trends(nights:SavedNight[],boss:string){
  const sorted=[...nights].sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))
  const people=new Map<string,{name:string;job:string;records:{date:string;clean:number;total:number;best:number|null}[]}>()
  const rows=sorted.flatMap(n=>{
    const pulls=n.pulls.filter(p=>encounter(p)===boss)
    if(!pulls.length)return []
    const roster=new Map<string,{name:string;job:string;clean:number;total:number;best:number|null}>()
    for(const p of pulls){
      for(const m of p.members){
        if(!m.name||p.members.filter(x=>x.name===m.name&&x.job===m.job).length!==1)continue
        const key=JSON.stringify([m.name,m.job])
        const x=roster.get(key)??{name:m.name,job:m.job,clean:0,total:0,best:null}
        x.total++
        if(!m.died)x.clean++
        if(n.complete===true&&p.kill)x.best=Math.min(x.best??Infinity,p.duration)
        roster.set(key,x)
      }
    }
    const classes=new Map<string,number>()
    for(const [key,x] of roster){
      classes.set(x.job,(classes.get(x.job)??0)+1)
      const history=people.get(key)??{name:x.name,job:x.job,records:[]}
      history.records.push({date:n.date,clean:x.clean,total:x.total,best:x.best})
      people.set(key,history)
    }
    const kills=pulls.filter(p=>p.kill)
    return [{...n,wipes:pulls.length-kills.length,best:n.complete===true&&kills.length?Math.min(...kills.map(p=>p.duration)):null,classes,size:roster.size}]
  })
  const players=[...people.values()].map(x=>{
    const last=x.records[x.records.length-1],prior=x.records[x.records.length-2]
    const gain=prior?Math.round(100*(last.clean/last.total-prior.clean/prior.total)):null
    const kills=x.records.flatMap(r=>r.best===null?[]:[r.best])
    return {...x,last,prior,gain,best:kills.length?Math.min(...kills):null}
  }).sort((a,b)=>(b.gain??-101)-(a.gain??-101)||a.name.localeCompare(b.name))
  return {rows,players}
}
