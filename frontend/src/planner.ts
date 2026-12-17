import { coverage, time, type EventRow, type Player } from './coverage.ts'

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
