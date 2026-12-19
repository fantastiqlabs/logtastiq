type NodeInfo = {id:number; max:number; tree:number}
export type Ranks = Record<string, number>

export function talentSummary(nodes:NodeInfo[], ranks:Ranks, peers:Ranks[]) {
  const limits = new Map(nodes.map(n=>[String(n.id), n.max]))
  const invalid = (build:Ranks) => Object.keys(build).filter(id =>
    !limits.has(id) || !Number.isInteger(build[id]) || build[id]<0 || build[id]>limits.get(id)!
  ).map(Number)
  const unknown = invalid(ranks)
  const valid = peers.filter(p=>p && Object.keys(p).length && !invalid(p).length)
  const sample = valid.length
  const points = [0,0,0]
  const byId:Record<number,{rank:number; mean:number|null; picked:number}> = {}
  for(const {id,tree} of nodes){
    const rank = unknown.includes(id) ? 0 : ranks[id] ?? 0
    points[tree] += rank
    const values = valid.map(p=>p[id]??0)
    byId[id] = {rank, mean:sample ? values.reduce((a,b)=>a+b,0)/sample : null,
      picked:values.filter(v=>v>0).length}
  }
  return {points, unknown, sample, byId}
}

export const minimumPeers = 3

export function talentDifferences(summary:ReturnType<typeof talentSummary>) {
  const {points,unknown,sample,byId} = summary
  const marks = new Map<number,'Popular'|'Rank gap'|'Unusual'>()
  if(unknown.length || !points.some(Boolean) || sample<minimumPeers) return marks
  for(const [id,{rank,mean,picked}] of Object.entries(byId)){
    if(!rank && picked*2>sample) marks.set(+id,'Popular')
    else if(rank && picked*4<sample) marks.set(+id,'Unusual')
    else if(rank && mean!==null && mean-rank>=1) marks.set(+id,'Rank gap')
  }
  return marks
}
