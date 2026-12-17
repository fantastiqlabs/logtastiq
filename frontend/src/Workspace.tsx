import { useEffect, useRef, useState } from 'react'
import { Target, Flag, ArrowUp, BookOpen, ChartNoAxesCombined, HeartPulse, List, Shield, Swords, Users, WandSparkles, Waypoints } from 'lucide-react'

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

const destinations = [
  ['Overview','.report-heading',ChartNoAxesCombined],['Recap','.recap-anchor, .local-log-panel .recap',Flag],['Survival','.raid-deaths',HeartPulse],
  ['Bosses','.progression-section',Swords],['Pull review','.analysis-section, .local-encounter-control',List],
  ['My Performance','.coaching',Target],['Class & plans','.class-review',Users],['Learn','.learning',BookOpen],['Mechanics','.mechanics',Waypoints],
  ['Compare','.benchmark-card',WandSparkles],['Players','.leader-grid, .local-player-source-grid',Users],
  ['Buffs','.long-buff-coverage, .long-buff-section',Shield],
] as const

export function jump(selector:string) {
  const element = document.querySelector<HTMLElement>(selector)
  if (!element) return
  if (element instanceof HTMLDetailsElement) element.open = true
  const focus = element.querySelector<HTMLElement>(':scope > summary') ?? element
  if (focus === element) focus.tabIndex = -1
  focus.focus({preventScroll:true})
  element.scrollIntoView({block:'start'})
}

export function SectionNav({local=false, analysis=false}:{local?:boolean;analysis?:boolean}) {
  const nav=useRef<HTMLElement>(null)
  const [active,setActive]=useState('')
  const [available,setAvailable]=useState<string[]>([])
  useEffect(()=>{
    const items=destinations.map(([label,selector])=>({
      label,element:document.querySelector(local ? '.local-log-panel :is('+selector+')' : selector)
    })).filter(item=>item.element)
    setAvailable(items.map(i=>i.label))
    function update() {
      const top=(nav.current?.offsetHeight ?? 0)+28
      const current=items.filter(i=>i.element!.getBoundingClientRect().top <= top).sort((a,b)=>b.element!.getBoundingClientRect().top-a.element!.getBoundingClientRect().top)[0]
      setActive(current?.label ?? items[0]?.label ?? '')
    }
    update()
    window.addEventListener('scroll',update,{passive:true})
    return ()=>window.removeEventListener('scroll',update)
  },[local,analysis])
  useEffect(()=>{
    const el=nav.current?.querySelector<HTMLElement>('[aria-current]')
    if (el && nav.current) nav.current.scrollLeft=el.offsetLeft-nav.current.clientWidth/2+el.offsetWidth/2
  },[active])
  return <nav className="section-nav" ref={nav} aria-label="Report sections">
    {destinations.filter(([label])=>available.includes(label)).map(([label,selector,Icon])=>
      <button key={label} aria-current={active===label?'location':undefined} onClick={()=>jump(local ? '.local-log-panel :is('+selector+')' : selector)}>
        <Icon size={16} aria-hidden="true"/>{label}
      </button>)}
    <button aria-label="Back to top" title="Back to top" onClick={()=>jump('.topbar')}><ArrowUp size={16}/></button>
  </nav>
}
