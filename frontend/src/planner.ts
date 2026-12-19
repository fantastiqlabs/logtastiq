import { coverage, time, type EventRow, type Player } from './coverage.ts'

export function planScope(site:string|undefined, boss:string, difficulty?:number|null) {
  return JSON.stringify(['logtastiq-plan-v1',site ?? 'upload',boss,difficulty])
}

export type Plan = {
  phase:string; job:string; spell:string; primary:string; backup:string; targets:string[]
  from:number; until:number|null; interval:number|null
}
export const jobs = ['Debuff','Party buff','Defensive','Interrupt','Dispel','Healing']
export const blank:Plan = { phase:'',job:'Debuff',spell:'',primary:'',backup:'',targets:[],from:0,until:null,interval:null }

export function readPlans(value:string|null):Plan[] {
  const plans = JSON.parse(value ?? '[]')
  if (!Array.isArray(plans) || !plans.every(p => p && jobs.includes(p.job)
    && [p.primary,p.backup,p.spell,p.phase].every(s => typeof s === 'string')
    && Array.isArray(p.targets) && p.targets.every((s:unknown) => typeof s === 'string')
    && Number.isFinite(p.from) && (p.until === null || Number.isFinite(p.until))
    && (p.interval === null || Number.isFinite(p.interval)))) throw Error('Invalid assignments')
  return plans
}

export function provider(players:Player[],name:string) {
  const matches = players.filter(p => p.name === name)
  return matches.length === 1 ? matches[0].id : undefined
}

export function inspectPlan(plan:Plan, events:EventRow[], players:Player[], duration:number) {
  const start = plan.from * 1000
  const end = Math.min(duration,(plan.until ?? Infinity)*1000)
  const main = provider(players,plan.primary)
  const backup = provider(players,plan.backup)
  const targets = plan.targets.length ? plan.targets : ['']
  const spells = plan.spell.split('|').map(s => s.trim()).filter(Boolean)
  const selected = (e:EventRow) => spells.includes(e[5]) || (!spells.length && plan.job === 'Healing')
  return targets.map(target => {
    const relevant = events.filter(e => e[0] >= start && e[0] < end && (!target || e[4] === target) && selected(e))
    const hits = relevant.filter(e => {
      switch(plan.job) {
        case 'Interrupt': return e[1] === 'interrupt'
        case 'Dispel': return e[1] === 'dispel'
        case 'Healing': return e[1] === 'heal'
        case 'Debuff': return ['apply','refresh'].includes(e[1])
        default: return ['gain','renew','cast'].includes(e[1])
      }
    })
    const assigned = hits.filter(e => e[2] === main)
    const backupHits = hits.filter(e => e[2] === backup)
    const notes:string[] = []
    if (end <= start) notes.push('Window outside pull')
    if (!main) notes.push('Primary missing or ambiguous')
    if (plan.backup && !backup) notes.push('Backup missing or ambiguous')
    if (plan.job === 'Interrupt') {
      for (const e of relevant.filter(e => e[1] === 'completed')) notes.push(time(e[0]) + ' completed')
    }
    if (plan.interval && ['Debuff','Party buff'].includes(plan.job)) {
      let last = start
      for (const e of [...assigned,...backupHits].sort((a,b)=>a[0]-b[0])) {
        if (e[0]-last > plan.interval*1000) notes.push(time(last)+'–'+time(e[0])+' check refresh')
        last = e[0]
      }
      if (end-last > plan.interval*1000) notes.push(time(last)+'–'+time(end)+' check refresh')
    }
    const aura = ['Debuff','Party buff','Defensive'].includes(plan.job)
    let percent:number|null = null
    if (aura && target && main && end > start) {
      const ids = new Set(events.filter(e => e[4] === target && selected(e) && e[3]).map(e=>e[3]))
      if (ids.size === 1) {
        const rows = events.filter(e => e[1] === 'death' || selected(e)).map(e => {
          const copy:EventRow=[...e]
          if (e[1] !== 'death') copy[5]=plan.spell
          return copy
        })
        const result = coverage(rows,[...ids][0],plan.spell,'',start,end)
        if (result.covered) percent = Math.round(result.covered * 100 / (end-start))
        if (result.uncertain) notes.push('Partial aura evidence')
        notes.push(...result.gaps.map(s => s+' unconfirmed'))
      } else if (ids.size > 1) notes.push('Multiple targets share this name')
    }
    const timeline = relevant.filter(e => ['immune','stack','interrupt','dispel','apply','refresh','gain','renew','lose','remove','completed','heal','cast'].includes(e[1]))
    return {target,notes,percent,assigned:assigned.length,backup:backupHits.length,timeline}
  })
}

export function overlaps(events:EventRow[],spells:Set<string>,duration:number) {
  const active = new Map<string,EventRow>()
  const results:string[] = []
  for (const e of events) {
    if (e[0] > duration) break
    if (e[1] === 'death') {
      for (const [key,row] of active) if (row[3] === e[3]) active.delete(key)
    }
    if (!spells.has(e[5])) continue
    const key = JSON.stringify([e[2],e[3],e[5]])
    if (['lose','remove','dispel'].includes(e[1])) {
      for (const [k,row] of active) if (row[3] === e[3] && row[5] === e[5] && (k === key || e[1] === 'dispel')) active.delete(k)
    } else if (['gain','renew'].includes(e[1]) && !active.has(key)) {
      for (const row of active.values()) if (e[3] === row[3]) results.push(time(e[0])+' · '+e[4]+' · '+row[5]+' + '+e[5])
      active.set(key,e)
    }
  }
  return results
}

export function suggestPlans(players:Player[],events:EventRow[]) {
  const groups=new Map<string,Map<string,number>>()
  const playersById=new Map(players.map(p=>[p.id,p]))
  const targets=new Map<string,Map<string,number>>()
  for(const [,kind,id,target,name,spell,amount] of events){
    const p=playersById.get(id)
    if(!p||!provider(players,p.name))continue
    const duty=kind==='interrupt'?'Interrupt':kind==='dispel'?'Dispel':
      kind==='apply'&&/^Curse of /i.test(spell)?'Debuff':
      kind==='cast'&&/^(Shield Wall|Last Stand|Divine Shield|Blessing of Protection|Barkskin|Ice Block|Power Word: Shield|Divine Protection|Ice Barrier)$/i.test(spell)?'Defensive':
      kind==='heal'&&id!==target&&playersById.has(target)&&amount?'Healing':''
    if(!duty||!spell||/^Ability \d+$/.test(spell))continue
    const key=duty==='Healing'?duty:duty+'|'+spell
    const weights=groups.get(key)??new Map<string,number>()
    weights.set(p.name,(weights.get(p.name)??0)+(duty==='Healing'?amount!:1))
    groups.set(key,weights)
    if(duty==='Healing'&&name&&provider(players,name)){
      const values=targets.get(p.name)??new Map<string,number>()
      values.set(name,(values.get(name)??0)+amount!)
      targets.set(p.name,values)
    }
  }
  const plans:Plan[]=[]
  const assigned=new Set<string>()
  for(const [key,weights] of groups){
    const [job,spell='']=key.split('|')
    const names=[...weights.keys()].sort((a,b)=>weights.get(b)!-weights.get(a)!)
    const primary=job==='Debuff'?names.find(n=>!assigned.has(n)):names[0]
    if(!primary)continue
    if(job==='Debuff')assigned.add(primary)
    const turns=['Interrupt','Healing','Defensive'].includes(job)?names:[primary]
    for(const [i,person] of turns.entries()){
      if(job==='Healing'&&weights.get(person)!<Math.max(...weights.values())*.15)continue
      const ally=job==='Healing'?[...(targets.get(person)??[])].sort((a,b)=>b[1]-a[1])[0]?.[0]:undefined
      const backup=names.length>1 && job!=='Defensive'?names[(names.indexOf(person)+1)%names.length]:''
      plans.push({...blank,job,spell,primary:person,backup,targets:ally?[ally]:[],
        phase:job==='Interrupt'?'Turn '+(i+1):''})
    }
  }
  return plans
}

export function briefing(boss:string,plans:Plan[]){
  const clean=(s:string)=>s.replace(/[@`*_~<>\r\n]/g,' ')
  return ['**'+clean(boss)+' · Raid plan**',...plans.map(p=>[
    clean(p.job),clean(p.phase),clean(p.spell),clean(p.primary),
    p.backup?'backup '+clean(p.backup):'',p.targets.length?'→ '+p.targets.map(clean).join(', '):'',
    p.from||p.until?p.from+'s–'+(p.until==null?'end':p.until+'s'):'',
    p.interval?'refresh every '+p.interval+'s':''].filter(Boolean).join(' · '))].join('\n')
}
