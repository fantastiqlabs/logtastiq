import type { EventRow } from './coverage'
import type { Role } from './preparation'
import type { Peer } from './rotation'

export type Gear = Record<string,unknown>
export type Profile = {recordedRole?:Role;potionUses?:number;ammo?:string|null;id:number;averageItemLevel?:number|null;gear:Gear[];specName:string|null;uptimes:{name:string;percent:number|null}[]}
export type Ranked = Peer & {buffs?:string[];weaponBuff?:boolean}
export const consumable = /potion|elixir|flask|well fed$|wizard oil|mana oil|sharpening|weightstone|supreme power|distilled wisdom|winterfall firewater/i
export const norm = (s:string)=>s.toLowerCase().replace(/[^a-z]/g,'')
export function roleFor(job:string,build:string):Role {
  if (/protection|guardian|tank/i.test(build)) return 'Tank'
  if (/restoration|holy|discipline|healer/i.test(build)) return 'Healer'
  return ['Rogue','Warrior','Paladin'].includes(job) || /feral|enhancement/i.test(build) ? 'Melee' : 'Ranged'
}
export function matchPeers(peers:Ranked[],duration:number,build:string,role:Role,job:string) {
  return peers.filter(p=>p.duration>0 && Math.abs(p.duration-duration)<=duration*.25 &&
    !!p.spec && roleFor(job,p.spec)===role && (!build || norm(p.spec)===norm(build)))
}

const slots = ['Head','Neck','Shoulders','Shirt','Chest','Waist','Legs','Feet','Wrists','Hands','Ring 1','Ring 2',
  'Trinket 1','Trinket 2','Back','Main hand','Off hand','Ranged','Tabard']
export function gearReview(gear:Gear[]) {
  const checks:string[]=[]
  const weapon:string[]=[]
  for (const item of gear) {
    const n = typeof item.slot==='number' ? item.slot : -1
    const slot = slots[n] || String(item.name ?? 'Unspecified item')
    if (item.id===0) {
      if (n>=0 && ![3,16,17,18].includes(n) && slots[n]) checks.push(slot+' · empty slot')
      continue
    }
    if (!item.id) continue
    if ([0,2,4,6,7,8,9,14,15].includes(n) && (item.permanentEnchant===0 || item.enchant===0)
        && !item.permanentEnchant && !item.enchant && !item.permanentEnchantName && !item.enchantName)
      checks.push(slot+' · check enchant eligibility (explicitly empty)')
    if (Array.isArray(item.gems)) {
      const filled = item.gems.filter(g=>g && (typeof g!=='object' || g.id)).length
      if ((typeof item.socketCount==='number' && item.socketCount>filled) || item.gems.some(g=>g===0 || g?.id===0))
        checks.push(slot+' · check empty socket')
    }
    if ([15,16].includes(n) && item.temporaryEnchant)
      weapon.push(slot+' · '+String(item.temporaryEnchantName || 'temporary enchant #'+item.temporaryEnchant))
  }
  return {checks,weapon}
}

export function hints(events:EventRow[],id:string,job:string,build:string) {
  const casts=events.filter(e=>e[1]==='cast' && e[2]===id)
  const notes:{at:number;text:string}[]=[]
  const resource = ({Warlock:'Life Tap',Mage:'Evocation',Hunter:'Aspect of the Viper',Druid:'Innervate',
    Rogue:'Adrenaline Rush',Warrior:'Bloodrage',Paladin:'Divine Plea',Priest:'Shadowfiend',Shaman:'Shamanistic Rage'} as Record<string,string>)[job]
  const refill=casts.find(e=>e[5]===resource)
  if (refill) notes.push({at:refill[0],text:resource+' · check resource headroom and incoming damage before using it. Resource levels are unavailable.'})
  const dot=({Warlock:/^(Corruption|Immolate|Unstable Affliction)$/,Mage:/^Living Bomb$/,Priest:/^(Vampiric Touch|Shadow Word: Pain)$/,
    Druid:/^(Moonfire|Insect Swarm)$/,Hunter:/^Serpent Sting$/,Rogue:/^Rupture$/,Shaman:/^Flame Shock$/} as Record<string,RegExp>)[job]
  const removed=new Map<string,number>()
  for (const [at,kind,source,target,name,spell] of events) {
    if (!target || source!==id || !dot?.test(spell)) continue
    const key=target+'|'+spell
    if (kind==='remove') removed.set(key,at)
    if (kind==='apply' || kind==='refresh') {
      const end=removed.get(key)
      if (end!=null && at-end>=3000) notes.push({at,text:spell+' · '+((at-end)/1000).toFixed(1)+'s before reapplication on '+name+'. Check target availability and refresh timing.'})
      removed.delete(key)
    }
  }
  const reset=casts.find(e=>/^(Readiness|Cold Snap|Preparation)$/.test(e[5]))
  if (reset) notes.push({at:reset[0],text:reset[5]+' · reset recorded. Compare cooldowns on either side separately.'})
  const burst=casts.find(e=>/^(Combustion|Arcane Power|Icy Veins|Death Wish|Rapid Fire|Metamorphosis|Avenging Wrath|Adrenaline Rush|Elemental Mastery|Shadow Dance|Bestial Wrath|Berserk)$/.test(e[5]))
  const potion=casts.find(e=>/potion/i.test(e[5]))
  if (burst && potion) notes.push({at:potion[0],text:potion[5]+' landed '+(Math.abs(potion[0]-burst[0])/1000).toFixed(1)+'s '+(potion[0]<burst[0]?'before ':'after ')+burst[5]+'. Check whether the shared potion window was needed for survival.'})
  if (burst) notes.push({at:burst[0],text:(build||job)+' · '+burst[5]+'. Check whether holding for a vulnerable phase or potion window would improve overlap.'})
  return notes.sort((a,b)=>a.at-b.at)
}

export function shopping(items:string[],attempts:number) {
  const quantity=Math.max(1,Math.min(100,Math.floor(attempts)||1))
  return [...new Set(items.filter(Boolean))].map(item=>({item,quantity}))
}

// Only explicit equipment metadata can identify ammunition. A cast name or
// ranged weapon type cannot distinguish different arrows or bullets.
export function ammunition(...records:(Gear|undefined)[]){
  for(const r of records){
    for(const field of ['ammo','ammunition']){
      const item=r?.[field] as Gear|string|undefined
      const name=(typeof item==='object'?item?.name:item)??r?.[field+'Name']
      if(typeof name==='string'&&name.trim()&&!/^\d+$/.test(name.trim()))return name.trim()
      const id=(typeof item==='object'?item?.id:undefined)??r?.[field+'ItemID']
      if(typeof id==='number'&&Number.isInteger(id)&&id>0)return 'Item #'+id
    }
  }
  return null
}
