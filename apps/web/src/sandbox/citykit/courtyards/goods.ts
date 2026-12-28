import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { passengerKit } from '../civic/passengers'
import { finishedWorks } from '../surface'
import { shop } from './goodsParts'
import type { Load } from './goodsPlan'
import { wheelStop } from './goodsMotor'
import { cage } from './goodsCage'
import { palletPump, stillage } from './goodsFreight'

const trolley=passengerKit.find(p=>p.id==='street-furniture-porters-trolley')!

// Reuse the municipal baggage truck at the school, guest house and
// Registry. The three climates already have separate workshop drawings
// at actual scale. Other goods use the narrower freight handling kit.
export function equipment(g:Works,theme:PortTheme,lod:number,kind:Load){
  if(kind==='porter')return trolley.draw(g,theme,lod===2?'near':'far')
  const a=shop(finishedWorks(g,theme,kind),theme,lod)
  switch(kind){
    case 'pump':return palletPump(a)
    case 'cage':return cage(a)
    case 'stillage':return stillage(a)
    case 'charging':return wheelStop(a,true)
    case 'wheel-stop':return wheelStop(a,false)
  }
}
