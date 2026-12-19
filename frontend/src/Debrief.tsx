import { useEffect, useRef, useState } from 'react'
import { localNotes, snapshot } from './debrief'
import type { summarize } from './recap'

export function Debrief({data,code}:{data:ReturnType<typeof summarize>;code:string}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const [versions,setVersions] = useState<string[]>([])
  const [names,setNames] = useState(false)
  const [text,setText] = useState('')

  useEffect(()=>{
    if (versions.length) dialog.current?.showModal()
  },[versions])

  async function generate() {
    setBusy(true)
    setMessage('')
    const site = new URLSearchParams(location.search).get('site')==='fresh'?'fresh':'forever'
    try {
      const response = await fetch('/api/reports/debrief',{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify(snapshot(data,code,site)),
      })
      if (!response.ok) throw Error()
      const {debrief} = await response.json()
      const previews = [false,true].map(show=>debrief+'\n'+localNotes(data,site,show,key=>localStorage.getItem(key)))
      setVersions(previews)
      setText(previews[0])
      setNames(false)
    } catch { setMessage('Could not generate the debrief. Try again.') }
    finally { setBusy(false) }
  }

  return <>
    <button disabled={busy} onClick={generate}>{busy?'Preparing…':'Generate Debrief'}</button>
    {!versions.length && message && <span role="status">{message}</span>}
    <dialog className="news-dialog debrief" ref={dialog} aria-label="Discord preview" onClose={()=>{setVersions([]);setText('');setMessage('')}}>
      <div><h2>Discord preview</h2><button onClick={()=>dialog.current?.close()}>Close</button></div>
      <label><input type="checkbox" checked={names} onChange={e=>{
        setNames(e.target.checked)
        setText(versions[Number(e.target.checked)])
        setMessage('')
      }}/> Include player names</label>
      <p>Changing this option resets edits. Evidence links can reveal the roster. Nothing posts automatically.</p>
      <textarea aria-label="Edit debrief" rows={19} maxLength={2000} value={text}
        onChange={e=>{setText(e.target.value);setMessage('')}}/>
      <div><span>{text.length} / 2000</span><span role="status">{message}</span>
        <button disabled={!text.trim() || text.length>2000} onClick={async()=>{
          try { await navigator.clipboard.writeText(text); setMessage('Copied') }
          catch { setMessage('Select and copy the text manually.') }
        }}>Copy to Clipboard</button></div>
    </dialog>
  </>
}
