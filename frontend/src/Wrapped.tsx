import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { preview, type Night } from './wrappedPreview'

function download(text:string, extension:'md'|'json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], {type:extension==='md'?'text/markdown':'application/json'}))
  a.download = 'raid-night-wrapped.'+extension
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

export function Wrapped({url,updated}:{url:string;updated:number}) {
  const [status,setStatus] = useState('')
  const query = useQuery<Night>({
    queryKey:['wrapped',url,updated],
    queryFn:async()=>{
      const response = await fetch(url)
      if (!response.ok) throw new Error('Report unavailable')
      return response.json()
    }, retry:false, refetchOnWindowFocus:false,
  })
  const night = query.data
  if (!night) return <p role="status">{query.isError
    ? <>Could not load Wrapped. <button onClick={()=>query.refetch()}>Try again</button></>
    : 'Reading boss results…'}</p>
  if (!night.pulls) return <p role="status">{preview(night)}</p>
  const text = preview(night)
  return <section className="review recap" aria-label="Raid Night Wrapped">
    <h3>Raid Night Wrapped</h3>
    <p>Anonymous preview for the entire report. Recap filters do not apply. Nothing is posted automatically.</p>
    <div className="recap-share">
      <pre>{text}</pre>
      <button onClick={async()=>{
        try { await navigator.clipboard.writeText(text); setStatus('Copied') }
        catch { setStatus('Select the preview to copy manually.') }
      }}>Copy Markdown</button>{' '}
      <button onClick={()=>download(text,'md')}>Save Markdown</button>{' '}
      <button onClick={()=>download(JSON.stringify({...night,markdown:text},null,2),'json')}>Save JSON</button>
      <span role="status"> {status}</span>
    </div>
  </section>
}
