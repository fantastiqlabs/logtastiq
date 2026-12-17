import {ExternalLink} from 'lucide-react'
import {logLink,type LogTarget} from './log-link'
import './log-link.css'

export function LogLink({label='View on Warcraft Logs',...target}:LogTarget & {label?:string}) {
  const href=logLink(target)
  return href?<a className="log-source" href={href} target="_blank" rel="noopener noreferrer"
    title={label+(target.fight?' · Pull #'+target.fight:'')+(target.tab?' · '+target.tab:'')+' · Opens in a new tab'}>
    {label}<ExternalLink size={13} aria-hidden="true"/></a>:null
}
