import {useQuery} from '@tanstack/react-query'
import type {Playback} from './support'
import type {Attempt} from './progression'

export async function read<T>(path:string,signal:AbortSignal):Promise<T>{
  const res=await fetch('/api/reports/'+path,{signal})
  if(!res.ok) throw Error('Unavailable')
  return res.json()
}

export function useReplay(site:string|undefined,code:string|undefined,pull:Attempt|undefined,enabled:boolean) {
  return useQuery({queryKey:['replay',site,code,pull?.id,pull?.duration],enabled:enabled&&!!code&&!!pull,
    queryFn:({signal})=>read<Playback>(code+'/fights/'+pull?.id+'/class-review?replay=true&site='+site,signal),
    retry:false,staleTime:60000,refetchOnWindowFocus:false})
}
