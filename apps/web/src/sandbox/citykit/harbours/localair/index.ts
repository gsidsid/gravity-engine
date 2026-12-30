import type { PortTheme } from '../../../berths/reserve'
import { interval, type Book } from '../plan'
import { localPads } from './locations'
import { bearings, bearingSurvey, threshold } from './bearings'
import { terminal, hallSurvey } from './terminal'
import { passage, passageSurvey } from './passage'
import { apron } from './apron'
import { tender } from './tender'
export { localPads, type LocalPad } from './locations'

/** One gate-local public departure hall, three individually streamed
 * cantilevers. A vacant stand never records a collision wall above its
 * touchdown zone. The third stand includes the parked tender envelope. */
export function localAir(book: Book, theme: PortTheme) {
  const rows=localPads(theme), edge=threshold[theme]
  book('local air departures',hallSurvey(theme,rows),d=>terminal(d,rows))
  for(const [i,p] of rows.entries()) {
    const {id,x,y,z}=p
    const bounds=[
      ...bearingSurvey(p,theme), ...passageSurvey(p,edge),
      interval(x-72,x+72,z-67,z+72,y-27,y+.16),
      interval(x-47,x+47,z+54,z+66,y-.5,y+3.1),
    ]
    for(const s of [-1,1]) {
      const q=x+60*s
      bounds.push(interval(q-11,q+11,z-49,z+49,y-2,theme==='ice'?y+20:y+5))
    }
    if(p.occupied)bounds.push(interval(x-18,x+18,z-18,z+18,y,y+14))
    book('local air '+id,bounds,d=>{
      bearings(d,p)
      passage(d,p,edge,i)
      apron(d,p,i)
      if(p.occupied)tender(d,p)
    })
  }
}
