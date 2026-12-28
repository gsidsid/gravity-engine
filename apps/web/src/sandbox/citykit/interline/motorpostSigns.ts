import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { arrowGreen as aperture, lightbox, opal } from '../roadlights/lightbox'
import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import type { V } from '../../vessel/geometry'
import { legend, pad, slab } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { arrow } from '../transfers/approachMarks'
import { shade } from '../transfers/finishes'
import { a1 } from './motorpostMarks'
import { hands, ochre, steel } from './section'

const emerald=metal.enamel(0x25453f), navy=metal.enamel(0x1d384c)

// Rotate the two readings into the approach frame on top of the
// gantry. Both are face-drawn, so the same metal stencil can be read
// from a cockpit or a vehicle. +X is outward, on the positive-Z pair.
function sky(d:Yard,s:-1|1):Yard{
  const point=([u,v,w]:V):V=>[s*v,w,s*(7.2+u)]
  const direction=([u,v,w]:V):V=>[s*v,w,s*u]
  const t:typeof d.t=Object.create(d.t)
  t.face=(p,m,n,ns,tag)=>d.t.face(p.map(point),m,direction(n),ns?.map(direction),tag)
  const g:Works=Object.create(d.g,{g:{value:t}})
  return {...d,t,g,mid:true}
}

export function directions(d:Yard,s:-1|1){
  const {mid,fine}=d
  const road=returnWall(d,0,s*7.2,s<0?1:-1)
  const sign={...road,mid:true}
  const title=s>0?'RING':'PORT',plate=s>0?emerald:navy
  // The side of each sheet returns past its support girder. Recess
  // the illuminated legend behind the gutter lip. Only the front of
  // the cut-out has luminous stock. Its sides use ordinary metal.
  lightbox(road,[0,14.132,13.438,4.729,[.419,.926,.419,.419]],1.529,2.721,plate,s>0?'way':'port')
  lightbox(road,[-4.63,14.164,3.565,3.554,[.624,.624,.243,.243]],2.647,2.898,shade,'route')
  a1(road,-4.642,14.142,2.898,2.548,opal)
  legend(sign,title,1.084,14.147,2.742,6.974,2.503,opal)
  arrow(road,5.362,14.213,2.721,1.713,2,aperture)
  for(const k of hands) {
    const u=k*2.7
    slab(road,[u,10.993,4.698,2.016,.242],1.228,2.412,ink,.085)
    arrow(road,u,10.986,2.412,1.371,0,aperture)
    if(!mid)continue
    road.box(rib,u,11.901,2.523,4.331,.213,.814,.061)
    for(const j of hands){
      road.box(steel,u+j*1.921,11.007,2.436,.173,1.274,.172)
      if(fine)for(const q of hands)
        road.t.pipe(zinc,[u+j*1.921,11.007+q*.418,2.481],[u+j*1.921,11.007+q*.418,2.547],.052,6)
    }
  }
  pad(d,0,s*7.2,7.836,13.362,16.253,17.128,.826,shade,.127)
  const roof=sky(d,s)
  a1(roof,-4.534,1.162,17.128,2.282,opal)
  legend(roof,title,1.573,1.209,17.145,8.454,2.348,opal)
  for(const k of hands)arrow(roof,k*2.7,-1.743,17.128,2.003,2,aperture)
  if(!mid)return
  for(const k of hands){
    const a=k*5.934
    d.box(k<0?ochre:steel,-1.298*s,17.139,(7.2+a)*s,3.608,.123,.147)
    road.box(steel,a,16.35,2.891,.528,.227,1.06,.049)
  }
  if(fine)for(let j=0;j<5;j++){
    const x=-5.331+j*2.083
    road.t.pipe(zinc,[x,12.038,2.644],[x,12.038,2.771],.067,6)
  }
}
