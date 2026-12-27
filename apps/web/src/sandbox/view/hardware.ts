import type {Tick, Triple} from '../simulation/schema'
import {clamp} from '../simulation/frames'
import type {Point} from './gizmo'
const locations={
 nose:[11.9,-.12,0],cabin:[8.1,1.65,0],pod:[.9,1.62,0],drive:[-7.28,.14,3.5]
} satisfies Record<string,Triple>
export type PartId=keyof typeof locations
export const parts=Object.keys(locations) as PartId[]
// Only the warnings are mounted on the model. Each dot is on the relevant
// subassembly. Fan out short leaders when a tail-on view stacks two parts.
export function equipment(){
 const elements=parts.map(k=>document.querySelector<HTMLElement>('[data-part="'+k+'"]'))
 return function update(t:Tick,project:(v:Triple)=>Point,w:number,h:number,show:boolean,inside:boolean){
   const used:Point[]=[]
   for(const [index,part] of parts.entries()){
      const el=elements[index],condition=t.hardware?.[part]
      if(!el)continue
      const heat=condition?.heat??0,damage=1-(condition?.integrity??1)
      const hot=heat>=.5,broken=damage>1e-6
      if(!show||(!hot&&!broken)){el.hidden=true;continue}
      const p=inside?{x:w*.18+16*(3-index),y:h*.27+index*18,z:0}:project(locations[part])
      if(p.z<0||p.z>=1||p.x<0||p.x>w||p.y<0||p.y>h){el.hidden=true;continue}
      el.hidden=false
      el.dataset.hot=String(hot);el.dataset.damaged=String(broken)
      el.style.setProperty('--heat',clamp(heat)*100+'%')
      el.style.setProperty('--health',clamp(1-damage)*100+'%')
      el.style.setProperty('--tint',heat>.88?'#ff4f32':heat>.72?'#ff8834':'#ffcd6a')
      const dx=inside?0:p.x>w*.5?22:-22
      const q={x:clamp(p.x+dx,24,w-24),y:clamp(p.y-(inside?0:25),24,h-24),z:0}
      while(used.some(o=>Math.abs(o.x-q.x)<53&&Math.abs(o.y-q.y)<18))q.y+=19
      used.push(q)
      el.style.transform=`translate3d(${q.x}px,${q.y}px,0)`
      el.style.setProperty('--length',Math.hypot(p.x-q.x,p.y-q.y)+'px')
      el.style.setProperty('--theta',Math.atan2(p.y-q.y,p.x-q.x)+'rad')
   }
 }
}
