import type { Capital } from '../../urban/chart'
import type { PortTheme } from '../../berths/reserve'
import type { V } from '../../vessel/geometry'
import { airport } from '../mobility/arterial'
import { apronEV } from '../garages/apronPlan'
import { portEV } from '../garages/portPlan'
import { fastCharge } from '../mobility/marques/registry'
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
    id:theme+'/A1/ev',kind:'ev',name:fastCharge(theme),front:[-dz,0,dx],
    points:[{action:'connect',at:interaction,target:connector}],
    walks:[[foot(8.46,1.73),foot(8.46,4.14),foot(8.206,4.57),foot(8.206,6.77),
      foot(8.532,7.269),interaction]],
    vehicle:{bay,charger,turnIn,turnOut},
  }
}

// On the secured side the feeder road, standing space and reachable
// disconnect all turn with the apron. No path through the perimeter.
export function apronService(city:Capital,theme:PortTheme):Service|undefined{
  const ev=apronEV(city)
  if(!ev)return
  const {dx,dz,interaction,connector,bay,charger,turnIn,turnOut,walk}=ev
  return {
    id:theme+'/U1/ev',kind:'ev',name:'U1',front:[dz,0,-dx],
    points:[{action:'connect',at:interaction,target:connector}],
    walks:[walk],vehicle:{bay,charger,turnIn,turnOut},
  }
}
