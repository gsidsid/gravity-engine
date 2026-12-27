import type { Coating } from '../../vessel/geometry'
import { type Bench, sides, tin, coal, steel } from './craft.ts'
import { aged, bolt, iron } from './fabrication.ts'

// Thin metal leaves on each side of the closing shutter, folded into a
// hidden spring roller. A closed rectangular trail would erase the shadow
// gap between the leaves, so each extrusion has its own rolled section.
export function shutter(b:Bench,width:number,z:number,drop:number,finish:Coating){
  const {g,m,n,fine}=b
  const u=width*.5-.246
  g.pipe(m.seam,[-u,2.711,z],[u,2.711,z],.094,n)
  for(const s of sides){
    const x=s*(u-.11)
    g.box(iron,[x,1.422,z],[.074,2.641,.129],.021)
    g.box(coal,[x-s*.029,1.403,z],[.03,2.56,.087])
    g.box(m.trim,[x-s*.026,1.413,z+.07],[.042,2.561,.019],.007)
    if(fine){
      for(let j=0;j<4;j++)bolt(b,[x-s*.022,.391+j*.607,z+.08],.018)
      g.box(m.seam,[x,2.721,z],[.164,.248,.241],.027)
      g.pipe(tin,[x,2.718,z+.11],[x,2.718,z+.138],.073,n)
      g.pipe(coal,[x,2.718,z+.122],[x,2.718,z+.146],.038,8)
    }
  }
  const panels=fine?Math.ceil(drop/.058):3
  const pitch=drop/panels
  for(let i=0;i<panels;i++){
    const y=2.718-pitch*(i+.5)
    g.box(aged(finish,.961+.078*Math.cos(i*1.76)),[0,y,z+.061],[u*2-.185,pitch-.003,.041],fine?.008:0)
    if(fine)g.pipe(steel,[-u+.107,y-pitch*.447,z+.079],[u-.107,y-pitch*.447,z+.079],.0062,7)
  }
  g.box(iron,[0,2.706-drop,z+.054],[2*u-.205,.046,.086],.012)
  g.box(coal,[0,2.679-drop,z+.054],[2*u-.226,.021,.048])
}

