import { time, type Review } from './coverage.ts'

export function hunter(data:Review, id:string, duration:number) {
  const partial = data.incomplete.includes('casts')
  const casts = data.events.filter(([at,kind,source]) =>
    kind === 'cast' && source === id && at >= 0 && at <= duration).sort((a,b) => a[0]-b[0])
  const traps = casts.filter(e => / Trap$/.test(e[5]))
  const shots = casts.filter(e => /(?: |-)Shot$/.test(e[5]))
  const autoTimes = new Set(shots.filter(e => e[5] === 'Auto Shot').map(e => e[0]))
  const windows: {start:number; end:number; between:string[]}[] = []
  let start:number|undefined
  let between:string[] = []
  for (const [at,,,,,spell] of casts) {
    if (spell === 'Auto Shot') {
      if (start !== undefined && at > start && !partial) {
        windows.push({start,end:at,between})
      }
      start = at
      between = []
    } else if (start !== undefined && !autoTimes.has(at)) {
      between.push(time(at)+' '+spell)
    }
  }
  const bins = Math.ceil(duration/5000)
  const pets = (data.pets ?? []).filter(p => p.owner === id).map(p => {
    const times = p.casts.filter(t => t >= 0 && t <= duration)
    const active = new Set(times.map(t => Math.min(bins-1,Math.floor(t/5000)))).size
    return {...p,times,active,bins,percent:!partial && bins > 0 && active ? 100*active/bins : null}
  })
  return {partial,shots,windows,traps,pets}
}
