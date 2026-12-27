import type { PortTheme } from '../berths/reserve'
import type { Eye } from '../metropolis/intercity'
import type { Works } from '../port/kit'
import { lock } from './lock'
import { harbour } from './harbour'
import { roots, moorings, type DockCut } from './moorings'
import basins from './basins.json' with {type:'json'}
import type {Basin} from './chart'
import type { Streets } from './batches'

/** Continuous terrain contact is independent of the detail level. The
 * footing alone changes height between an exposed ledge and a valley. */
export function docks(streets:Streets,sites:Basin[],theme:PortTheme,cuts?:DockCut[]){
  const orders=sites.map(([x,z,y,embed,c,s,id,a,b,depth])=>{
    const {site:[u,v],wings,name}=basins[id]
    const top=Math.max(...wings.map(wing=>wing[4]))
    const foot=streets.part(name+' foundation',g=>roots(g,theme,id))
    const layers=[lock,moorings,harbour].map((draw,index)=>{
      const base=(g:Works)=>draw===moorings?moorings(g,theme,id,false,cuts?.[id]):draw(g,theme,id,false)
      const title=name+[' lower city',' terrace',' docks'][index]
      const model=streets.part(title,base)
      if(index===0||index===2)model.early={theme,basin:id,layer:index}
      return {base:model,title,detail:(g:Works)=>{base(g);draw(g,theme,id,true)}}
    })
    return (eye:Eye)=>{
      const dx=eye.x-x,dz=eye.z-z,h=eye.y-y
      const i=Math.abs(dx*c-dz*s),j=Math.abs(dx*s+dz*c)
      const range=Math.hypot(Math.max(i-u,0),Math.max(j-v,0),Math.max(0,-h-embed,h-top))
      if(range>250&&!streets.visible(x,y+(top-embed)*.5,z,Math.hypot(u,v,(top+embed)*.5)))return
      streets.stand(foot,x,y-20,z,c,s,1,(embed-20)/100,1)
      const inside=i<a&&j<b
      for(let k=0;k<layers.length;k++){
        const layer=layers[k]
        let mesh=layer.base
        const close=k===0
          ?Math.hypot(Math.max(0,i-a),Math.max(0,j-b),Math.max(0,h,-depth-h))
          :Math.hypot(inside?Math.min(a-i,b-j):Math.max(i-u,0),Math.max(j-v,0),Math.max(0,h-(k===1?0:top),-h))
        if(close<225){
          const detailed=streets.part(layer.title+' near',layer.detail)
          if(streets.request(detailed))mesh=detailed
        }
        streets.stand(mesh,x,y,z,c,s)
      }
    }
  })
  return (eye:Eye)=>{for(const submit of orders)submit(eye)}
}
