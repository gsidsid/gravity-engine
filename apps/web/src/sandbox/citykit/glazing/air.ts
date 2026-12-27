import type {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {Scene} from '@babylonjs/core/scene'

// The weather simulation is shared with the flight instruments. Change
// just the optical path over an active capital. An outgoing city may
// still exist while its successor prepares, so track the roots separately.
type State={root:TransformNode; amount:number}
const active=new WeakMap<Scene,Set<State>>()
function fade(a:number,b:number,x:number){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return 1-t*t*(3-2*t)
}
export function airColumn(root:TransformNode,base:number){
  const scene=root.getScene()
  let group=active.get(scene)
  if(!group)active.set(scene,group=new Set())
  const state={root,amount:0}
  group.add(state)
  const dispose=()=>group.delete(state)
  root.onDisposeObservable.addOnce(dispose)
  return {
    update(eye:{x:number;y:number;z:number}) {
      state.amount=fade(18500,25700,Math.hypot(eye.x,eye.z))*fade(1250,3900,eye.y-base)
    },
    dispose,
  }
}
export function cityAir(scene:Scene){
  const group=active.get(scene)
  let amount=0
  if(group)for(const city of group)if(city.amount>amount&&city.root.isEnabled())amount=city.amount
  return amount
}
