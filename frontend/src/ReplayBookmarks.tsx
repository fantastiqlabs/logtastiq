import {useState} from 'react'
import {BookmarkPlus, Pencil, Trash2} from 'lucide-react'
import {stamp} from './progression'
import {LABEL_LENGTH,MAX_BOOKMARKS,nextLabel,parseBookmarks,type Bookmark} from './bookmarks'

type Props={storageKey:string;duration:number;at:number;seek:(t:number)=>void}
function load(key:string,duration:number){
  try{return {items:parseBookmarks(localStorage.getItem(key),duration),temporary:false}}
  catch{return {items:[],temporary:true}}
}

export function ReplayBookmarks({storageKey,duration,at,seek}:Props){
  const [{items,temporary},setState]=useState(()=>load(storageKey,duration))
  const [edit,setEdit]=useState<Bookmark|null>(null)
  const existing=items.find(b=>b.at===at)
  const full=items.length>=MAX_BOOKMARKS
  function update(rows:Bookmark[]){
    const next=parseBookmarks(JSON.stringify(rows),duration)
    let unavailable=false
    try{
      if(next.length)localStorage.setItem(storageKey,JSON.stringify(next))
      else localStorage.removeItem(storageKey)
    }catch{unavailable=true}
    setState({items:next,temporary:unavailable})
    setEdit(null)
  }
  function begin(b:Bookmark){
    seek(b.at)
    setEdit(b)
  }
  return <div className="replay-marks">
    <div className="transport">
      <button type="button" disabled={full&&!existing} onClick={()=>begin(existing??{at,label:nextLabel(items)})}>
        <BookmarkPlus size={16}/> {existing?'Rename bookmark':'Bookmark this moment'}
      </button>
      <small role="status">{items.length} / {MAX_BOOKMARKS} · {temporary?'Storage unavailable. Changes last until you leave this replay.':'Saved in this browser for this pull.'}</small>
    </div>
    {edit&&<form className="transport" onSubmit={e=>{
      e.preventDefault()
      if(edit.label.trim())update([...items.filter(b=>b.at!==edit.at),edit])
    }}>
      <strong>{stamp(edit.at)}</strong>
      <input aria-label="Bookmark name" autoFocus onFocus={e=>e.currentTarget.select()} maxLength={LABEL_LENGTH}
        value={edit.label} onChange={e=>setEdit({...edit,label:e.target.value})} onKeyDown={e=>{if(e.key==='Escape')setEdit(null)}}/>
      <button disabled={!edit.label.trim()}>Save bookmark</button>
      <button type="button" onClick={()=>setEdit(null)}>Cancel</button>
    </form>}
    {!!items.length&&<div className="mark-list">{items.map(b=><div key={b.at}>
      <button type="button" aria-label={'Jump to '+b.label} onClick={()=>{setEdit(null);seek(b.at)}}><time>{stamp(b.at)}</time> {b.label}</button>
      <button type="button" aria-label={'Rename '+b.label} title="Rename" onClick={()=>begin(b)}><Pencil size={15}/></button>
      <button type="button" aria-label={'Delete '+b.label} title="Delete" onClick={()=>update(items.filter(i=>i.at!==b.at))}><Trash2 size={15}/></button>
    </div>)}</div>}
  </div>
}
