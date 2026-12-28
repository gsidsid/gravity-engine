import type { Capital } from '../../urban/chart'
import type { PortTheme } from '../../berths/reserve'
import type { V } from '../../vessel/geometry'
import { airport } from '../mobility/arterial'
import { portEV } from '../garages/portPlan'
import { merchant } from '../merchants/shops'
import type { Service } from './directory'

// The elevated public A1 stand has no street address or pedestrian
// crossing from the high-speed median. The walk begins beside the
// parked vehicle, continues on its outside, then turns behind the plug.
export function portService(city:Capital,theme:PortTheme):Service|undefined{
  const ev=portEV(airport(city).roads[0])
  if(!ev)return
  const {x,y,z,dx,dz,interaction,connector,bay,charger,turnIn,turnOut}=ev
  const foot=(a:number,b:number):V=>[x+a*dx-b*dz,y,z+a*dz+b*dx]
  return {
    id:theme+'/A1/ev',kind:'ev',name:merchant(theme,'CHARGE').name,front:[-dz,0,dx],
    points:[{action:'connect',at:interaction,target:connector}],
    walks:[[foot(8.46,1.73),foot(8.46,4.14),foot(8.206,4.57),foot(8.206,6.77),
      foot(8.532,7.269),interaction]],
    vehicle:{bay,charger,turnIn,turnOut},
  }
}
