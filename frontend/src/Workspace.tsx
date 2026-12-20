import {Gauge,Stethoscope} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { History, ClipboardCheck, ScanSearch, Award, Timer, Target, Flag, BookOpen, ChartNoAxesCombined, HeartPulse, Swords, Users, GitCompare, PlayCircle } from 'lucide-react'

export function Skyline() {
  return <svg className="skyline" aria-hidden="true" viewBox="0 0 540 208" preserveAspectRatio="xMaxYMax meet">
    <defs>
      <linearGradient id="moon" x2="0" y2="1">
        <stop stopColor="var(--pop)" stopOpacity=".94"/><stop offset="1" stopColor="var(--pop)" stopOpacity=".16"/>
      </linearGradient>
      <linearGradient id="mist" x2="0" y2="1">
        <stop stopColor="var(--cool)" stopOpacity=".5"/><stop offset="1" stopColor="var(--cool)" stopOpacity=".1"/>
      </linearGradient>
      <path id="pine" d="M0 0l-5 16 3-1-6 12 4-2-7 14 9-3v8h4v-8l9 3-7-14 4 2-6-12 3 1Z"/>
    </defs>
    <g fill="none" stroke="var(--pop)" opacity=".42">
      <circle cx="338" cy="109" r="94"/><circle cx="338" cy="109" r="88" strokeDasharray="1 6"/>
      <path d="M215 109h245M338 4v17M333 15l5-6 5 6-5 6Z"/>
    </g>
    <circle cx="338" cy="109" r="74" fill="url(#moon)"/>
    {Array.from({length:42},(_,i)=><circle key={i} cx={95+i*113%438} cy={6+i*17%106} r={i%4===0?1.3:.65} fill="var(--ink)" opacity=".6"/>)}
    {[ [186,48],[233,81],[424,40],[477,75] ].map(([x,y])=><path key={x} transform={`translate(${x} ${y})`} fill="var(--pop)" d="M0-7 1-1 6 0 1 1 0 7-1 1-6 0-1-1Z"/>)}
    <path fill="url(#mist)" d="M0 180 132 115 162 128 212 93 251 125 286 91 346 154 399 113 427 124 492 73 540 111V208H0Z"/>
    <path fill="var(--ink)" opacity=".36" d="m184 113 28-20 25 21-25-12-4 6 1-8Zm276-14 32-26 23 18-20-9-7 8 1-8Z"/>
    <path fill="var(--panel)" d="M0 196 93 163 144 168 193 138 219 150 263 127 307 156 378 130 411 143 480 107 540 132V208H0Z"/>
    <g fill="var(--ground)">
      <path d="M212 193 278 154 296 151 305 132 368 125 382 151 405 155 445 208H190Z"/>
      <path d="M287 149v-31h-4l12-32 11 32h-4v14h6V94h-4l12-34 11 34h-4v13h5V78h-4l14-49 14 49h-4v29h8V93h-4l11-32 11 32h-4v39h5v-18h-3l10-25 9 25h-4v41H287Z"/>
      <path d="M338 32V17l25 5-12 3 10 3-21-1v6Z"/>
      <path d="M0 208v-19l110-5 70-31 60 25 79 22 71-21 82-42 68-18v89Z"/>
      {Array.from({length:35},(_,i)=><use key={i} href="#pine" transform={`translate(${i*16} ${182- (i>24 ? (i-24)*6 : Math.max(0,32-Math.abs(i-11)*6))}) scale(${.6+(i*7%11)/14})`} />)}
    </g>
    <path fill="var(--pop)" d="M336 87h4v12h-4zm-21 16h2v7h-2zm47 0h2v7h-2zm-68 20h2v6h-2zm86-3h2v7h-2zm-48 26v-17l6-8 6 8v17Z"/>
    <path d="m338 146-19 15 24 5-33 10 21 6-47 19" stroke="var(--pop)" opacity=".55" strokeWidth="1.5" fill="none"/>
  </svg>
}

export function jump(selector:string) {
  const element = document.querySelector<HTMLElement>(selector)
  if (!element) return
  if (element instanceof HTMLDetailsElement) element.open = true
  const focus = element.querySelector<HTMLElement>(':scope > summary') ?? element
  if (focus === element) focus.tabIndex = -1
  focus.focus({preventScroll:true})
  element.scrollIntoView({block:'start'})
}

const views = [
  ['recap','Recap',Flag,'Raid priorities, highlights and sharing'],
  ['survival','Survival',HeartPulse,'Deaths by ability, wipes, Hall of Shame and progression'],
  ['detective','Wipe Detective',ScanSearch,'Death clusters and the moments around a wipe'],
  ['awards','Raid Awards',Award,'Raid highlights and downloadable cards'],
  ['history','Guild Progress',History,'Saved nights, attendance and personal records'],
  ['efficiency','Efficiency',Timer,'Combat time, resets and raid comparisons'],
  ['timing','Raid times',Gauge,'Compare matched reports by boss, wipe, trash and gap time'],
  ['bosses','Bosses',Swords,'Choose a pull to review'],
  ['stats','Stats',ChartNoAxesCombined,'Damage, healing, deaths and player breakdowns'],
  ['doctor','Raid Doctor',Stethoscope,'Priorities and evidence for the selected pull'],
  ['rotations','Rotations',Gauge,'DPS gaps, player casts and talent comparison'],
  ['readiness','Readiness',ClipboardCheck,'Equipment, buffs and supplies'],
  ['coach','My Performance',Target,'Report card, coaching, gear and shopping list'],
  ['practice','Replay',PlayCircle,'Dispels, healer mana, defensive coverage and opener comparisons'],
  ['learn','Learn',BookOpen,'Mechanics, abilities and preparation'],
  ['team','Team',Users,'Assignments, buffs, debuffs and rotations'],
  ['compare','Compare',GitCompare,'Compare your pull with another raid'],
] as const
export type View=typeof views[number][0]
export function useWorkspace(modern:boolean,local=false) {
  const [view,setView]=useState<View>('recap')
  const choose=(next:View)=>{
    setView(next)
    requestAnimationFrame(()=>{
      const nav=document.querySelector<HTMLElement>('.report-workspace')
      nav?.scrollIntoView({block:'start'})
      if (nav) {
        const selector=next==='coach'?'.coaching':next==='compare'?'.local-compare':''
        const details=selector && document.querySelector<HTMLDetailsElement>(selector)
        if (details) details.open=true
      }
    })
  }
  const whole=views.slice(0,8).filter(([id])=>!local || !['bosses','timing','efficiency','detective','awards','history'].includes(id))
  const groups=[['Entire raid',whole],['Selected pull',views.slice(8).filter(([id])=>!local||!['readiness','rotations','doctor'].includes(id))]] as const
  const pulling=modern && !whole.some(([id])=>id===view)
  const nav=modern && <nav className="report-views" aria-label="Report views">
    {groups.map(([label,items])=><div key={label} role="group" aria-label={label}>
      <small>{label}</small>
      {items.map(([id,title,Icon,hint])=><button key={id} title={hint} aria-pressed={view===id} onClick={()=>choose(id)}>
        <Icon aria-hidden="true" size={16}/>{title}</button>)}
    </div>)}
    <label>View<select aria-label="Report view" value={view} onChange={e=>choose(e.target.value as View)}>
      {groups.map(([label,items])=><optgroup key={label} label={label}>
        {items.map(([id,title,,hint])=><option key={id} value={id}>{title} · {hint}</option>)}
      </optgroup>)}
    </select></label>
    <span className="view-hint" aria-live="polite">{views.find(v=>v[0]===view)?.[3]}</span>
  </nav>
  return {view:modern?view:null,title:modern?views.find(v=>v[0]===view)?.[1]:null,nav,pulling,choose}
}

export function Panel({active,show,children}:{active:View|null;show:View;children:ReactNode}) {
  if(!active) return <>{children}</>
  return <div className="view-panel" hidden={active!==show}>{children}</div>
}

export function Topic({modern,title,children}:{modern:boolean;title:string;children:ReactNode}) {
  if (!modern) return <>{children}</>
  return <details className="topic">
    <summary>
      <span>{title}</span>
      <span className="topic-action">
        <span className="topic-show">Show evidence</span>
        <span className="topic-hide">Hide evidence</span>
      </span>
    </summary>
    {children}
  </details>
}
