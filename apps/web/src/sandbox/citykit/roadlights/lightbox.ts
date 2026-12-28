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

// Four different kinds of edge are useful here. Straight mitres fold a
// chassis out of sheet. A saw cut clears the rain collector. A compressed
// gasket needs a finite inside radius. An angle cleat has a square heel.
// Keep the face and side courses on the same perimeter at every station.
export function lightbox(d:Yard,[x,y,w,h,clip]:Panel,z0:number,z:number,
    finish:Coating,film:Film) {
  const depth=z-z0,small=Math.min(w,h)
  const lip=Math.min(.051,depth*.223,small*.021)
  const rim=Math.min(.063,small*.019)
  const chamfers=typeof clip==='number'?[clip,clip,clip,clip]:clip
  const [sheet,guide]=films[film]
  const badge=film==='route'&&w<4.5, blade=film==='blade'
  const slim=h<1.5&&w>5
  // Start at the lower left and travel counterclockwise. The directed cut
  // on a Range junction tab points into the supporting rain trough.
  const corners=chamfers.map((c,i)=>{
    if(d.ice)return {arc:d.fine?5:d.mid?3:2,r:Math.min(small*.104,.194,c*.91)}
    if(d.dry){
      const cut=blade?i===1||i===3:badge?i>1:false
      return {arc:1,r:cut?Math.min(.145,c):0}
    }
    if(blade||badge)return {arc:1,r:(blade?i<2:i===2)?c:0}
    const relief=film==='advisory'?i===0||i===1:film==='port'?i===3:i===2
    return {arc:1,r:relief?Math.min(c,slim?.116:.294):0}
  })
  function ring(inset:number,q:number){
    const a=x-w*.5+inset,b=x+w*.5-inset
    const c=y-h*.5+inset,e=y+h*.5-inset
    const line:V[]=[]
    for(let i=0;i<4;i++){
      const u=i===0||i===3?a:b,v=i<2?c:e
      const {arc,r}=corners[i]
      if(!r){line.push([u,v,q]);continue}
      const radius=Math.max(.019,r-(arc===1?2-Math.SQRT2:1)*inset)
      const cx=u+(u===a?radius:-radius),cy=v+(v===c?radius:-radius)
      for(let j=0;j<=arc;j++){
        const angle=(i+2+j/arc)*Math.PI*.5
        line.push([cx+radius*Math.cos(angle),cy+radius*Math.sin(angle),q])
      }
    }
    return line
  }
  let prev=ring(0,z0)
  d.t.face(prev,finish,back)
  function strip(inset:number,q:number,coat:Coating){
    const next=ring(inset,q)
    for(let i=0;i<prev.length;i++){
      const j=(i+1)%prev.length
      const a=prev[i],b=prev[j],c=next[j],e=next[i]
      d.t.face([a,b,c,e],coat,cross(sub(b,a),sub(e,a)))
    }
    prev=next
  }
  // Only the diffuser and the small light guide emit toward the driver.
  // The copper flats have a crimped square return. The ice seal stands
  // proud of a recessed thermal gap to keep slush off the light guide.
  if(d.dry){
    strip(0,z-lip*.31,finish)
    strip(lip*.24,z+lip*.18,d.lip)
    strip(lip,z+lip*.18,d.spine)
  }else if(d.ice){
    strip(0,z-lip*.514,finish)
    strip(lip*.39,z+lip*.255,d.alum)
    strip(lip*.72,z+lip*.318,d.hull)
    strip(lip,z-lip*.018,ink)
  }else{
    strip(0,z-lip*.7,finish)
    strip(lip,z+lip*.3,d.lip)
  }
  if(d.mid)strip(lip+rim*.24,z+lip*.3,ink)
  strip(lip+rim,z+lip*.3,metal.optic(guide))
  strip(lip+rim+lip*.3,z,ink)
  d.t.face(prev,metal.optic(sheet),front)
}
