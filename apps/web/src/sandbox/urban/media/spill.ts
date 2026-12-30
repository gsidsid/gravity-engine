import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Projector } from '../../citykit/projectors/survey'
import type { Capital } from '../chart'

// One vertically extended emitter per plaza. The light belongs to this
// capital, not to the current camera or the last city to finish loading.
const order=['serevin','tenrib','vaulsh'] as const
const names=['projectionA','projectionB','projectionC']
type Source=[number,number,number,number]
const register=new WeakMap<Capital,Source[]>()

export function emit(city:Capital,sites:readonly Projector[]){
  const pools=order.map((id):Source=>{
    const site=sites.find(s=>s.id===id)
    if(!site)return [0,0,0,0]
    const {x,y,z,width,height}=site
    return [x,y+.51*height,z,1/(.94*height+.824*width)]
  })
  register.set(city,pools)
  return ()=>{if(register.get(city)===pools)register.delete(city)}
}

export function bindSpill(city:Capital,effect:Effect){
  const sources=register.get(city)
  for(let i=0;i<names.length;i++){
    if(!sources)effect.setFloat4(names[i],0,0,0,0)
    else {
      const [x,y,z,r]=sources[i]
      effect.setFloat4(names[i],x,y,z,r)
    }
  }
}
