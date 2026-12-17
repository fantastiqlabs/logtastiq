import type {EventRow,Player} from './coverage'
export const world=/Rallying Cry of the Dragonslayer|Spirit of Zandalar|Songflower Serenade|Warchief.s Blessing|Fengus. Ferocity|Mol.dar.s Moxie|Slip.kik.s Savvy|Sayge.s Dark Fortune|Might of Stormwind/i
export const families=[
  ['Priest','Fortitude',/Fortitude/i],['Mage','Intellect',/Arcane (Intellect|Brilliance)/i],
  ['Druid','Mark',/(Mark|Gift) of the Wild/i],['Paladin','Blessing',/Blessing of /i]
] as const
export function auditBuffs(player:Player,players:Player[],events:EventRow[]){
  const own=events.filter(e=>e[3]===player.id)
  const start=own.filter(e=>e[0]===0 && e[1]==='gain').map(e=>e[5])
  const lost=own.filter(e=>e[1]==='lose' && world.test(e[5])&&start.includes(e[5]))
  const check=families.filter(([job,,pattern])=>players.some(p=>p.className===job) &&
    events.some(e=>e[0]===0&&e[1]==='gain'&&pattern.test(e[5])) &&
    !start.some(s=>pattern.test(s))).map(([,label])=>label)
  return {start,lost,check:start.length?check:[],world:[...new Set(start.filter(s=>world.test(s)))]}
}
export function supplies(duration:number,pulls:number,wipes:number,reapply:number){
  const hours=Math.ceil(duration/3600000)
  return {potions:pulls,long:hours,short:hours+Math.min(wipes,reapply)}
}
