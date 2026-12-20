import type {Attempt} from './progression.ts'

export function bingo(pulls:Attempt[]) {
  const attempts=pulls.filter(p=>Number.isInteger(p.id)&&p.id>0&&typeof p.kill==='boolean'&&
    Number.isFinite(p.duration)&&p.duration>0).sort((a,b)=>a.id-b.id).map(p=>{
    const roster=new Set(p.roster.map(m=>m.id))
    const valid=p.events.filter(e=>roster.has(e.id)&&Number.isFinite(e.at)&&e.at>=0&&e.at<=p.duration)
    const deaths=valid.filter(e=>e.kind==='death')
    const revived=valid.some(e=>e.kind==='revive'&&deaths.some(d=>d.id===e.id&&d.at<e.at))
    const lost=new Set(deaths.map(e=>e.id)).size
    const cluster=deaths.some(d=>new Set(deaths.filter(e=>e.at>=d.at&&e.at<=d.at+5000).map(e=>e.id)).size>=3)
    return {p,revived,lost,cluster}
  })
  const tile=(label:string,test:(a:typeof attempts[number])=>boolean)=>({
    label,pull:attempts.find(test)?.p.id??null
  })
  const tiles=[
    tile('Kill in under two minutes',({p})=>!!p.kill&&p.duration<120000),
    tile('Three raiders down in five seconds',a=>a.cluster),
    tile('Death followed by a revive',a=>a.revived),
    tile('Five-minute fight',({p})=>p.duration>=300000),
    tile('Boss defeated',({p})=>!!p.kill),
    tile('Wipe in the first minute',({p})=>!p.kill&&p.duration<60000),
    tile('Kill without deaths',({p,lost})=>!!p.kill&&!!p.rosterComplete&&p.roster.length>0&&!lost),
    tile('Kill after a revive',({p,revived})=>!!p.kill&&revived),
    tile('Five raiders down in one pull',a=>a.lost>=5)
  ]
  const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
    .filter(line=>line.every(i=>tiles[i].pull!==null)).length
  const preview=['Raid Bingo · '+lines+(lines===1?' line':' lines'),
    ...[0,3,6].map(i=>tiles.slice(i,i+3).map(t=>t.pull?'🟩':'⬜').join('')),
    ...tiles.filter(t=>t.pull).map(t=>'✓ '+t.label)].join('\n')
  return {tiles,lines,preview}
}
