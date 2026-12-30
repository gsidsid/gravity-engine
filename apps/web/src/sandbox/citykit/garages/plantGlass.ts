import type { Capital } from '../../urban/chart'
import type { PortTheme } from '../../berths/reserve'
import { airport } from '../mobility/arterial'
import type { Collector } from '../tenants/returnsFilm'
import { portEV } from './portPlan'
import { cabinLights, cabinFace } from './plantWindows'

/** The station is anchored to the departure road, independent of the angles
 * on nearby ward plots. Register both glass faces in the normal city pass. */
export function plantGlass(city:Capital,theme:PortTheme){
  const ev=theme==='ice'?portEV(airport(city).roads.find(q=>q.atrium)):undefined
  return (out:Collector,eye:{x:number,y:number,z:number})=>{
    if(!ev||(ev.x-eye.x)**2+(ev.y-eye.y)**2+(ev.z-eye.z)**2>108**2)return
    const {x,y,z,dx:c,dz}=ev,s=-dz
    for(const q of cabinLights){
      const u=x+c*q.x+s*cabinFace,v=z-s*q.x+c*cabinFace
      out.set(q.panel,u-.008*s,y,v-.008*c,c,s)
      out.set(q.panel,u+.008*s,y,v+.008*c,-c,-s)
    }
  }
}
