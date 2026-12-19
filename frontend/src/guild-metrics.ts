import {encounter,type SavedNight,type Metric} from './history.ts'

type Sample={date:string;code:string;fight:number;metric:Metric;causes:string[];eligible:boolean}
type Series={name:string;job:string;spec:string;role:string;identity:string;samples:Sample[]}
export function guildMetrics(nights:SavedNight[],boss:string,kill:boolean,field:'dps'|'hps'){
  const series=new Map<string,Series>()
  for(const n of [...nights].sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))){
    const pulls=n.pulls.filter(p=>encounter(p)===boss&&p.kill===kill&&p.difficulty!=null)
    const eligible=n.complete===true&&pulls.every(p=>p.members.length&&p.members.every(m=>m.metric))
    for(const p of pulls){
      for(const m of p.members){
        if(!m.metric||!m.causes||!p.id||!m.name||!m.job||m.job==='Unknown')continue
        const {identity,spec,role}=m.metric
        if(p.members.filter(x=>x.metric?.identity===identity).length!==1)continue
        const key=JSON.stringify([identity,m.job,spec,role])
        const row:Series=series.get(key)??{identity,name:m.name,job:m.job,spec,role,samples:[]}
        row.name=m.name
        row.samples.push({date:n.date,code:n.code,fight:p.id,metric:m.metric,causes:m.causes,eligible})
        series.set(key,row)
      }
    }
  }
  const rows=[...series.values()].map(row=>{
    const nights=new Map<string,number[]>()
    const causes=new Map<string,number>()
    let best:number|null=null
    for(const s of row.samples){
      const value=s.metric[field]
      if(value!==null){
        nights.set(s.code,[...nights.get(s.code)??[],value])
        if(s.eligible)best=Math.max(best??0,value)
      }
      for(const cause of new Set(s.causes)){
        if(cause&&cause!=='Unknown ability')causes.set(cause,(causes.get(cause)??0)+1)
      }
    }
    const means=[...nights].map(([code,v])=>({code,count:v.length,mean:v.reduce((a,b)=>a+b,0)/v.length}))
    const prior=means[means.length-2]?.mean
    const gain=prior>0?Math.round(1000*(means[means.length-1].mean/prior-1))/10:null
    const potions=row.samples.filter(s=>s.metric.potion!==null)
    const deaths=row.samples.reduce((n,s)=>n+s.causes.length,0)
    return {...row,means,best,gain,deaths,potions,repeat:[...causes].filter(([,n])=>n>=2)}
  })
  return rows.map(row=>{
    const peers=rows.filter(r=>r.job===row.job&&r.role===row.role&&r.spec===row.spec)
    return {...row,leader:row.gain!==null&&row.gain>0&&row.gain===Math.max(...peers.map(r=>r.gain??0)),
      record:row.best!==null&&row.best===Math.max(...peers.map(r=>r.best??-1))}
  })
}
