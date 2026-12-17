import type { Attempt, Member, Moment } from './progression'

export const defaults = { boss:'', pull:'', job:'', player:'', mechanic:'', result:'' }
export type Scope = typeof defaults
export function members(pulls:Attempt[]) {
  // A later pull may add actors with lower IDs. Keep existing share links stable.
  const roster = new Map<string,Member>()
  for (const p of pulls) {
    for (const m of [...p.roster].sort((a,b) => a.id.localeCompare(b.id,'en'))) roster.set(m.id,m)
  }
  return [...roster.values()]
}

// Only report-relative roster positions enter links. Never serialize player names or upload IDs.
export function filters(pulls:Attempt[], hash:string) {
  const params = new URLSearchParams(hash.startsWith('#recap?') ? hash.slice(7) : '')
  const scope = {...defaults}
  for (const key of Object.keys(scope) as (keyof Scope)[]) scope[key] = params.get(key) || ''
  scope.player = members(pulls)[Number(scope.player)-1]?.id ?? ''
  return scope
}
export function sharePath(pulls:Attempt[], scope:Scope) {
  const params = new URLSearchParams()
  for (const [key,value] of Object.entries(scope)) {
    if (value) params.set(key,key === 'player' ? String(1+members(pulls).findIndex(m => m.id === value)) : value)
  }
  return '#recap?' + params
}

type Hit = Moment & { pull:Attempt; member:Member }
export function summarize(pulls:Attempt[], scope:Scope) {
  const selected = pulls.filter(p => (!scope.boss || scope.boss === p.boss)
    && (!scope.pull || scope.pull === String(p.id))
    && (!scope.result || (scope.result === 'kills' ? p.kill === true : p.kill === false)))
  const rows = selected.map(p => {
    const roster = new Map(p.roster.filter(m => (!scope.job || m.job === scope.job)
      && (!scope.player || scope.player === m.id)).map(m => [m.id,m]))
    const hits:Hit[] = []
    for (const e of p.events) {
      const member = roster.get(e.id)
      if (e.kind === 'death' && member && e.at >= 0 && e.at <= p.duration)
        hits.push({...e,member,pull:p})
    }
    return {p,roster,hits}
  }).filter(row => row.roster.size)
  const all = rows.flatMap(r => r.hits)
  const hits = all.filter(h => !scope.mechanic || h.ability === scope.mechanic)
  const byAbility = new Map<string,Hit[]>()
  for (const h of hits) {
    const bucket = byAbility.get(h.ability) ?? []
    bucket.push(h)
    byAbility.set(h.ability,bucket)
  }
  const priorities = [...byAbility.values()].sort((a,b) => b.length-a.length).slice(0,3)
  const scores = new Map<string,{member:Member; clean:number; kills:number; pulls:number; deaths:number}>()
  const wipes = new Map<string,typeof rows>()
  for (const row of rows) {
    const {p,roster,hits} = row
    if (p.kill === false) {
      const key = JSON.stringify([p.boss,p.difficulty])
      const group = wipes.get(key) ?? []
      group.push(row)
      wipes.set(key,group)
    }
    for (const member of roster.values()) {
      const s = scores.get(member.id) ?? {member,clean:0,kills:0,pulls:0,deaths:0}
      const deaths = hits.filter(h => h.id === member.id).length
      s.pulls++
      s.deaths += deaths
      if (p.kill) {
        s.kills++
        if (!deaths) s.clean++
      }
      scores.set(member.id,s)
    }
  }
  const trends = []
  for (const group of wipes.values()) {
    if (group.length < 2) continue
    const first = group[0], last = group[group.length-1]
    const end = Math.min(first.p.duration,last.p.duration)
    for (const member of first.roster.values()) {
      if (!last.roster.has(member.id)) continue
      const lived = (r:typeof first) => Math.min(end,...r.hits.filter(h => h.id === member.id).map(h => h.at))
      const gain = lived(last)-lived(first)
      if (gain >= 1000) trends.push({member,gain,first:first.p,last:last.p,end})
    }
  }
  const players = [...scores.values()]
  const best = Math.max(0,...players.map(s => s.clean))
  const winners = players.filter(s => best && s.clean === best)
  const improved = trends.sort((a,b) => b.gain-a.gain)
  return {rows,hits,players,winners,improved,priorities,missing:selected.length-rows.length,
    kills:rows.filter(r => r.p.kill).length, wipes:rows.filter(r => r.p.kill === false).length}
}

export function count(n:number, noun:string) {
  return n+' '+noun+(n===1?'':'s')
}

export function discord(data:ReturnType<typeof summarize>, names:boolean) {
  const {rows,kills,wipes,hits,priorities,winners,improved} = data
  const safe = (s:string) => s.replace(/[@<>*_~|`\r\n]/g,' ').slice(0,80)
  return [
    '**Raid recap · current selection**',
    [count(rows.length,'pull'),count(kills,'kill'),count(wipes,'wipe'),count(hits.length,'matching death')].join(' · '),
    ...priorities.map(([h,...rest],i) => (i+1)+'. Review '+safe(h.ability)+' × '+(rest.length+1)+' · pull #'+h.pull.id+' at '+Math.floor(h.at/1000)+'s'+(names?' · '+safe(h.member.name):'')),
    winners.length ? 'Most kills without a recorded death · '+winners[0].clean+' ('+count(winners.length,'player')+')'+(names?' · '+winners.slice(0,5).map(w=>safe(w.member.name)).join(', '):'') : '',
    improved.length ? 'Survival gain · +'+Math.floor(improved[0].gain/1000)+'s between wipes #'+improved[0].first.id+' and #'+improved[0].last.id+(names?' · '+safe(improved[0].member.name):'') : '',
    'Check assignments and wipe calls before drawing conclusions.',
  ].filter(Boolean).join('\n')
}

export function formatRaidDuration(milliseconds: number): string {
  const minutes = Math.floor(milliseconds / 60_000)
  if (minutes < 1 && milliseconds > 0) return '<1m'
  if (minutes < 60) return `${minutes}m`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}
