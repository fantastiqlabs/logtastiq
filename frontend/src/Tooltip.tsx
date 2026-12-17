import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

type Spell = {id:number;name:string;text:string;checked:number;source:string}

function Description({id,name}:{id:number;name:string}) {
  const query=useQuery<Spell>({
    queryKey:['forever-tooltip',id], retry:false,staleTime:0,
    refetchInterval:q=>q.state.data?Math.max(10000,900000-(Date.now()-q.state.data.checked*1000)):false,
    queryFn:async({signal})=>{
      const r=await fetch('/api/reports/forever/spells/'+id+'/tooltip',{signal,cache:'no-store'})
      if(!r.ok) throw Error('Unavailable')
      return r.json()
    },
  })
  const spell=query.data
  const matches=spell?.id===id && spell.name.trim().toLowerCase()===name.trim().toLowerCase()
  return <span className="spell-text" role="status">
    {query.isFetching?'Checking Forever spell…':!matches||query.isError?'No verified Forever text for spell #'+id:
      <>{spell.text}<a href={spell.source} target="_blank" rel="noreferrer">Warcraft DB Forever · #{id} ↗</a>
        Checked {new Date(spell.checked*1000).toLocaleString()} · current spell data</>}
  </span>
}

export function Tooltip({id,name,forever}:{id?:number|null;name:string;forever:boolean}) {
  const [open,setOpen]=useState(false)
  const [hover,setHover]=useState(false)
  const [preview,setPreview]=useState(false)
  useEffect(()=>{
    if(!hover) {setPreview(false);return}
    const timer=setTimeout(()=>setPreview(true),450)
    return ()=>clearTimeout(timer)
  },[hover])
  if(!forever||!id||!Number.isInteger(id)||id<1) return <>{name}</>
  return <span className="spell-tip" onPointerEnter={e=>{if(e.pointerType==='mouse')setHover(true)}}
    onPointerLeave={()=>setHover(false)} onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);setHover(false)}}}>
    <button type="button" aria-expanded={open||preview} onClick={()=>{setOpen(!open);setHover(false)}}>{name}</button>
    {(open||preview)&&<Description id={id} name={name}/>}
  </span>
}
