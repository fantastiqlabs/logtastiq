export type Bookmark={label:string;at:number}
export const MAX_BOOKMARKS=12
export const LABEL_LENGTH=48

export function bookmarkKey(site:string|undefined,code:string|undefined,pull:number,uploaded:boolean){
  if(uploaded||!site||!code||!/^[a-zA-Z0-9]{16}$/.test(code)||!Number.isInteger(pull)||pull<1)return null
  return 'logtastiq.bookmarks.v1:'+site+':'+code+':'+pull
}

export function parseBookmarks(raw:string|null,duration:number):Bookmark[]{
  if(!raw||!Number.isFinite(duration)||duration<=0)return []
  try{
    const rows:unknown=JSON.parse(raw)
    if(!Array.isArray(rows))return []
    const valid:Bookmark[]=[]
    for(const b of rows){
      if(!b||typeof b.label!=='string'||!b.label.trim()||b.label.length>LABEL_LENGTH||
        !Number.isFinite(b.at)||b.at<0||b.at>duration||valid.some(r=>r.at===b.at))continue
      valid.push({at:b.at,label:b.label.trim()})
      if(valid.length===MAX_BOOKMARKS)break
    }
    return valid.sort((a,b)=>a.at-b.at)
  }catch{return []}
}

export function nextLabel(bookmarks:Bookmark[]){
  const labels=new Set(bookmarks.map(b=>b.label))
  let count=1
  while(labels.has('Bookmark '+count))count++
  return 'Bookmark '+count
}
