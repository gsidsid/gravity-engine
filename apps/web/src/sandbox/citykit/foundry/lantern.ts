import { Z } from '../../vessel/geometry'
import { asset } from '../asset.ts'
import { amber, pilot, request } from './signal/machine.ts'
import { rain } from './signal/rain.ts'
import { snow } from './signal/snow.ts'
import { dust } from './signal/dust.ts'

/** Fold the beacon into the maintenance space at the back of the post.
 * The two-sided optical engine, ground loop and request actuator are
 * separate assemblies. A lamp is registered exactly once in both modes. */
export const tern = asset('street-furniture','street-foundry-tern-crossing',[.94,.61,2.63],{
  use: 'Face the push plate toward the queuing area. Keep 1.5 m behind the post for lowering the signal.',
  clearance: [.22,1.5,1.32,.22],
  sockets:[
    {name:'signal-loop',at:[-.221,0,-.036],normal:[0,-1,0]},
    {name:'request',at:[-.221,.989,.272],normal:Z},
  ],
},(w,theme,fine)=>{
  if(theme==='alpine'){
    rain(w.g,fine)
    w.lamp([.11,1.892,-.015],pilot[0],.71,-.59)
  }else if(theme==='ice'){
    snow(w.g,fine)
    w.lamp([.128,1.763,.17],pilot[0],.67,-.72)
  }else{
    dust(w.g,fine)
    w.g.box(amber,[-.16,1.833,.041],[.163,.019,.056],.003)
    w.lamp([-.16,1.821,.041],amber[0],.54,-.53)
  }
  request(w.g,theme,fine)
})
