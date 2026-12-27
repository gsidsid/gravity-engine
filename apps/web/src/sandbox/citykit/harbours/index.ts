import type { PortTheme } from '../../berths/reserve'
import type { Book, Contract } from './plan'
import { vector } from './vector/index'
import { harbourServices } from './services/index'
import { localAir } from './localair/index'
import { airportExpress } from './expressway'
import { cantilever } from './cantilever'
import { rangeSpan } from './rangespan/index'
import { plateWorks } from './lofts/press'
import { lofts } from './lofts/index'
import { dryward } from './dryward/index'
import { iceward } from './iceward/index'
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
    iceward(book)
  } else if(theme==='badlands'){
    basin(book)
    plateWorks(book)
    dryward(book)
  } else {
    cantilever(book)
    lofts(book)
    rangeSpan(book)
  }
  vector(book,theme)
  harbourServices(book,theme)
  localAir(book,theme)
  airportExpress(book,theme)
  return rows
}
