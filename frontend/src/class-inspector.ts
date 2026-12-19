import type {Member} from './averages'

export function inspectorGroups(players:Member[], roster:number[]) {
  const groups = new Map<string,Member[]>()
  const remaining = new Set(roster)
  for(const player of players){
    if(!remaining.delete(player.id)) continue
    const job = player.subType?.trim() || 'Unknown class'
    const group = groups.get(job) ?? []
    group.push(player)
    groups.set(job,group)
  }
  for(const group of groups.values()){
    group.sort((a,b)=>a.name.localeCompare(b.name) || a.id-b.id)
  }
  return [...groups].sort(([a],[b])=>a.localeCompare(b))
}
