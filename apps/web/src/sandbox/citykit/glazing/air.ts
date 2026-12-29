import type {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {PortTheme} from '../../berths/reserve'
import type { Capital, Ward } from '../../urban/chart'
import { districts } from '../roadlights/afterDark'
import { RailSurvey } from '../roadlights/railSurvey'
import { StreetFaces } from '../roadlights/streetscape'
import { RainShadow } from './rainShadow'
import type {Scene} from '@babylonjs/core/scene'

// The weather simulation is shared with the flight instruments. Change
// just the optical path over an active capital. An outgoing city may
// still exist while its successor prepares, so track the roots separately.
type State={faces:StreetFaces; rails:RailSurvey; canopy:RainShadow; root:TransformNode; amount:number; base:number; theme:PortTheme; centres:ReturnType<typeof districts>}
const active=new WeakMap<Scene,Set<State>>()
function fade(a:number,b:number,x:number){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return 1-t*t*(3-2*t)
}
export function airColumn(root:TransformNode,base:number,theme:PortTheme='alpine',wards:readonly Ward[]=[],city?:Capital){
  const scene=root.getScene()
  let group=active.get(scene)
  if(!group)active.set(scene,group=new Set())
  const state={faces:new StreetFaces(),rails:new RailSurvey(city),canopy:new RainShadow(),root,amount:0,base,theme,centres:districts(wards)}
  group.add(state)
  const dispose=()=>group.delete(state)
  root.onDisposeObservable.addOnce(dispose)
  return {
    canopy:state.canopy,
    faces:state.faces,
    rails:state.rails,
    update(eye:{x:number;y:number;z:number}) {
      state.rails.update(eye)
      state.amount=fade(18500,25700,Math.hypot(eye.x,eye.z))*fade(1250,3900,eye.y-base)
    },
    dispose,
  }
}
export function cityAir(scene:Scene){
  return activeColumn(scene)?.amount??0
}
export function activeColumn(scene:Scene){
  const group=active.get(scene)
  let best:State|undefined
  if(group)for(const city of group)if(city.amount>(best?.amount??0)&&city.root.isEnabled())best=city
  return best
}
