import type { PortTheme } from '../../berths/reserve'
import type { Book, Contract } from './plan'
import { cantilever } from './cantilever'
import { basin } from './basin'
import { escarpment } from './escarpment'
import { quarry } from './quarry'

/** Each entry streams in the gate's coordinate system. The same measured
 * volumes are consumed by both the terrain planner and the client. */
export function harbours(theme:PortTheme){
  const rows:Contract[]=[]
  const book:Book=(name,solid,draw)=>rows.push({name,solid,draw})
  if(theme==='ice'){
    quarry(book)
    escarpment(book)
  } else if(theme==='badlands')basin(book)
  else cantilever(book)
  return rows
}
