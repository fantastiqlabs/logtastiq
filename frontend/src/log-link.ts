export type LogTab='deaths'|'casts'|'damage-taken'|'damage-done'|'healing'|'buffs'|'dispels'|'interrupts'|'resources'|'debuffs'|'summary'
export type LogTarget={site:string;code:string;fight?:number;tab?:LogTab;source?:string|number;atMs?:number}
export function logLink({site,code,fight,tab,source,atMs}:LogTarget) {
  if(!['forever','fresh'].includes(site)||!/^\w+$/.test(code))return null
  const path='https://'+site+'.warcraftlogs.com/reports/'+code
  if(!fight||fight<1||!Number.isInteger(fight))return path
  const params=new URLSearchParams({fight:String(fight)})
  if(tab)params.set('type',tab)
  if(source && /^[1-9]\d*$/.test(String(source)))params.set('source',String(source))
  if(atMs != null && Number.isFinite(atMs) && atMs >= 0){
    params.set('start',String(Math.max(0,Math.floor(atMs)-1000)))
    params.set('end',String(Math.ceil(atMs)+1000))
  }
  return path+'#'+params
}
