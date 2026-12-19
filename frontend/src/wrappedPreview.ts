type Boss = {
  boss:string
  difficulty:number|null
  pulls:number
  kills:number
  fastest_ms:number|null
  fastest_ids:number[]
}
export type Night = {
  pulls:number
  kills:number
  wipes:number
  excluded:number
  bosses:Boss[]
  marathon_ms:number|null
  marathon_ids:number[]
}

const pulls = (ids:number[]) => ids.map(id=>'#'+id).join(', ')
const seconds = (ms:number) => ms/1000+'s'
const label = (b:Boss) => b.boss.replace(/[@<>*_~|`\r\n]/g,' ')+' · '+(b.difficulty===null?'difficulty unknown':'difficulty '+b.difficulty)

export function preview(n:Night) {
  const pending = n.bosses.filter(b=>!b.kills)
  if (!n.pulls) return 'No completed boss pulls with valid timing. Excluded '+n.excluded+'.'
  return [
    '**Raid Night Wrapped**',
    'Entire report · '+n.pulls+' completed boss pulls · '+n.kills+' kills · '+n.wipes+' wipes',
    n.excluded ? n.excluded+' excluded for missing results or invalid timing.' : '',
    '',
    '**Progress and fastest kills this report**',
    ...n.bosses.map(b=>label(b)+' — '+b.kills+'/'+b.pulls+' won'+
      (b.fastest_ms ? ' · '+seconds(b.fastest_ms)+' on '+pulls(b.fastest_ids)+(b.fastest_ids.length>1?' (tie)':'') : ' · still working on it')),
    !n.kills ? 'No confirmed kills. No speed records yet.' : '',
    '',
    '**One More Minute Club** · longest pull'+(n.marathon_ids.length>1?'s':'')+
      ' '+pulls(n.marathon_ids)+' · '+(n.marathon_ms ? seconds(n.marathon_ms) : 'time unavailable'),
    '',
    '**Next raid goal** · '+(pending.length
      ? 'Pick one cooldown assignment to rehearse on '+label(pending[0])+'.'
      : 'Repeat the clears and compare times on the same difficulty.'),
  ].join('\n').replace(/\n{3,}/g,'\n\n')
}
