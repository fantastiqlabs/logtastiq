import type {Attempt} from './progression'
import type {Role} from './preparation'
import type {activity} from './card'
import {stamp} from './progression.ts'
import {foreverFight} from './forever-raids.ts'
import {foreverEncounters} from './forever.ts'

const duties:Record<string,string> = {
  Druid:'battle resurrection', Hunter:'pull timing and pet positioning', Mage:'curse removal',
  Paladin:'blessings', Priest:'dispels', Rogue:'interrupts', Shaman:'totem coverage',
  Warlock:'curses', Warrior:'shouts'
}

type Input = {
  boss:string; encounter?:number; job:string; role:Role; fight:number; id:string
  attempts:Attempt[]; rotation:ReturnType<typeof activity>; incomplete:string[]; gear:string[]
}

export function homework({boss,encounter,job,role,fight,id,attempts,rotation,incomplete,gear}:Input) {
  const observed:string[]=[]
  const focus=attempts.find(p=>p.id===fight && p.boss===boss)
  const pulls=attempts.filter(p=>focus && p.boss===boss && p.kill!=null &&
    (p.id===fight || (focus.difficulty!=null && p.difficulty===focus.difficulty)) &&
    p.roster.some(m=>m.id===id)).sort((a,b)=>b.id-a.id).slice(0,3)
  for (const pull of pulls) {
    const death=pull.events.filter(e=>e.kind==='death' && e.id===id && Number.isFinite(e.at) && e.at>=0 && e.at<=pull.duration)
      .sort((a,b)=>a.at-b.at)[0]
    if (death) {
      observed.push('Review pull #'+pull.id+' · death at '+stamp(death.at)+(death.ability && death.ability!=='Unknown ability'?' · '+death.ability:''))
      break
    }
  }
  if (rotation.active && rotation.empty.length && !incomplete.includes('casts')) {
    const start=rotation.empty[0].at
    observed.push('Review '+stamp(start)+'–'+stamp(start+5000)+' · no spell cast recorded in '+rotation.empty.length+' of '+rotation.total+' full five-second windows.')
  }
  if (gear.length) observed.push(gear[0])

  const match=foreverFight(boss)
  const guide=match && (encounter==null || match.id===encounter)
    ? foreverEncounters.find(e=>foreverFight(e.lesson.name)?.id===match.id) : undefined
  const advice=[
    guide?.lesson.jobs[role] ?? 'Agree on positioning and a fallback plan for '+boss+'.',
    duties[job] ? 'Confirm who handles '+duties[job]+' before the pull.' : 'Confirm your assignment and backup with the raid leader.'
  ]
  return {observed,advice}
}
