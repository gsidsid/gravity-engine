import { metal } from '../../port/metalwork'
import { type Yard, back, front, ink } from '../../urban/admiralty/works'
import { type V, type Coating, cross, sub } from '../../vessel/geometry'
import type { Panel } from '../fabric/armour'

// The sky adaptation multiplies the power of the optical stock by up
// to 6.73 at night. These are lens transmission colours, in sRGB. A
// full white chip behind an opal mask would lose the counter in a 0.
export const opal=metal.optic(0x918d80)
export const amber=metal.optic(0xae6d1d)
export const arrowGreen=metal.optic(0x529875)
const films={
  advisory:[0x0a0c0e,0x613810],
  way:[0x071f19,0x426754],
  port:[0x091927,0x426079],
  route:[0x0b211e,0x25594f],
  blade:[0x0c0d0f,0x512f0f],
} as const
export type Film=keyof typeof films

// One closed, formed tray. Only the forward diffuser and its narrow
// light guide emit. Giving the whole extrusion a light material would
// create a second lamp facing the wrong carriageway. All joints share
// their physical edges, including the corners of the shallow reveal.
export function lightbox(d:Yard,[x,y,w,h,clip]:Panel,z0:number,z:number,
    finish:Coating,film:Film) {
  const depth=z-z0,small=Math.min(w,h)
  const lip=Math.min(.051,depth*.223,small*.021)
  const rim=Math.min(.063,small*.019)
  const chamfers=typeof clip==='number'?[clip,clip,clip,clip]:clip
  const [sheet,guide]=films[film]
  function ring(inset:number,q:number):V[]{
    const a=x-w*.5+inset,b=x+w*.5-inset
    const c=y-h*.5+inset,e=y+h*.5-inset
    const [j,k,l,m]=chamfers.map(v=>Math.max(.016,v-(2-Math.SQRT2)*inset))
    return [[a+j,c,q],[b-k,c,q],[b,c+k,q],[b,e-l,q],
            [b-l,e,q],[a+m,e,q],[a,e-m,q],[a,c+j,q]]
  }
  let prev=ring(0,z0)
  d.t.face(prev,finish,back)
  function strip(inset:number,q:number,coat:Coating){
    const next=ring(inset,q)
    for(let i=0;i<8;i++){
      const a=prev[i],b=prev[(i+1)%8],c=next[(i+1)%8],e=next[i]
      d.t.face([a,b,c,e],coat,cross(sub(b,a),sub(e,a)))
    }
    prev=next
  }
  strip(0,z-lip*.7,finish)
  strip(lip,z+lip*.3,d.lip)
  if(d.mid)strip(lip+rim*.24,z+lip*.3,ink)
  strip(lip+rim,z+lip*.3,metal.optic(guide))
  strip(lip+rim+lip*.3,z,ink)
  d.t.face(prev,metal.optic(sheet),front)
}
