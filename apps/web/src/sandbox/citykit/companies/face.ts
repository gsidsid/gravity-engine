import type {Works} from '../../port/kit'
import {metal} from '../../port/metalwork'
import type {V} from '../../vessel/geometry'
import {cut,type Dot} from './vector.ts'
import {lockup} from './layout.ts'

/** The sign shop casts the name in opal glass with a satin metal edge.
 * Centre is the receiving plane. Positive u runs right as seen from n.
 * All strokes return into that plane, so no separate text box or lamp
 * is needed. On narrow jambs the writing runs down the vertical. */
export function corporateFace(g:Works,id:number,center:V,u:V,n:V,width:number,height:number,detail:number) {
  const {dst,vertical}=lockup(id,width,height)
  const wall=metal.satin(0x766e65)
  const front=Math.min(.04,.045*Math.min(width,height))
  const back=-Math.min(.007,front*.4)
  for(const {path,x,y,w,h,rgb} of dst) {
    const shape=cut(path,detail>1?10:detail?6:4)
    const paint=metal.optic(rgb)
    const point=([a,b]:Dot,d:number):V=>{
      const i=x+w*a*.01,j=y+h*b*.01
      const l=vertical?-j:i,t=vertical?-i:-j
      return [center[0]+l*u[0]+d*n[0],center[1]+t,center[2]+l*u[2]+d*n[2]]
    }
    for(const strip of shape.tiles)g.g.face(strip.map(p=>point(p,front)),paint,n)
    for(const [a,b,direction] of shape.sides){
      const i=direction*(b[1]-a[1])*h,j=direction*(b[0]-a[0])*w
      const l=vertical?j:i,t=vertical?-i:j
      g.g.face([point(a,back),point(a,front),point(b,front),point(b,back)],wall,[l*u[0],t,l*u[2]])
    }
  }
}
