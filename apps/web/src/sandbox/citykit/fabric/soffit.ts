import { Inlay, octagon, type Plan } from '../../frontage/inlay'
import type { Coating, V } from '../../vessel/geometry'
import { type Yard, sides, down, rib, ink, zinc } from '../../urban/admiralty/works'
import { type Pocket, type End, insetHeight, soffitPlan } from './soffitPlan'

// Bearing strips are solid all the way up. The ducts and their inspection
// bars sit in openings in the lower skin, never below the flight survey.
function frame(d:Yard, wing:boolean, y:number, u:number, v:number){
  const point=(i:number,h:number,j:number):V=>wing?[v+j,y+h,u+i]:[u+i,y+h,v+j]
  const block=(m:Coating,i:number,h:number,j:number,w:number,r:number,b:number,k=0)=>{
    d.t.box(m,point(i,h,j),wing?[b,r,w]:[w,r,b],k)
  }
  return {point,block}
}

/** Scuppers and inspection boxes terminate in the sloping fascia. Its
 * shallowest return is +3 m over 19 m. Each case crosses the actual slope,
 * leaving a reveal behind the bonnet and a lit sill under its overhang. */
function outlet(d:Yard, wing:boolean, y:number, slot:End){
  const {u,v,side:s}=slot
  const {point,block}=frame(d,wing,y,u,v)
  const lens=d.dry?d.dim:d.light
  block(d.spine,0,6.94,s*2.8,29.78,10.92,6.84,1.06)
  block(ink,0,6.39,s*6.38,24.16,4.55,1.29)
  block(d.lip,0,9.88,s*6.38,26.84,2.18,3.1,d.fine?.32:0)
  block(lens,0,6.43,s*7.13,12.76,1.44,.52)
  d.g.lamp(point(0,6.43,s*7.41),lens[0],2.45)
  if(!d.mid)return
  block(d.service,0,3.78,s*5.81,21.46,1.04,2.88)
  for(const hand of sides){
    block(d.feature,hand*13.14,6.34,s*6.13,1.56,6.17,1.69,.22)
    block(d.p.frame,hand*8.96,6.3,s*6.93,3.61,3.64,.74)
    if(!d.fine)continue
    for(const h of [5.53,6.27,7.01])block(zinc,hand*8.96,h,s*7.31,3.03,.18,.39)
    for(const i of [2.75,5.73])block(rib,i*hand,6.43,s*7.37,.26,2.47,.32)
  }
}

function well(d:Yard, wing:boolean, y:number, bed:Pocket, plate:Inlay){
  const {u,v,a,b,lane}=bed
  const {point,block}=frame(d,wing,y,u,v)
  const profile=(h:number,r:number)=>octagon(0,0,a-r,b-r,7.3-.58*r).map(([i,j])=>point(i,h,j))
  let rim=profile(0,0)
  plate.cut(rim.map(([x,,z]):Plan=>[x,z]),null)
  const centre=point(0,0,0)
  const course=(h:number,r:number,m:Coating)=>{
    const next=profile(h,r)
    rim.forEach((p,i)=>{
      const j=(i+1)%rim.length,q=rim[j]
      d.t.face([p,q,next[j],next[i]],m,[centre[0]-(p[0]+q[0])/2,0,centre[2]-(p[2]+q[2])/2])
    })
    rim=next
  }
  course(1.62,1.62,d.lip)
  course(6.2,1.62,d.spine)
  course(insetHeight,3.82,d.service)
  d.t.face(rim,rib,down)

  // Copper exhaust pairs, closed ice-jacketed returns and the Alpine
  // rain gutter use the same transverse pick-up points. End sockets bite
  // into the end wall. Crossheads take the load at 32-49 metre intervals.
  const count=Math.max(2,Math.round(2*b/41))
  const pitch=2*b/count, span=2*b-1.64
  const rail=(s:number)=>s*a*(lane%2?.37:.47)
  if(d.dry){
    for(const s of sides){
      const i=rail(s)
      d.t.pipe(s<0?d.feature:d.lip,point(i,6.05,-span/2),point(i,6.05,span/2),1.98,d.fine?16:d.mid?12:8)
    }
    block(d.service,0,6.48,0,12.6,4.18,span-.13,d.mid?.58:0)
    if(d.mid)block(ink,0,4.31,0,9.06,.63,span-5.1)
  }else if(d.ice){
    for(const s of sides){
      block(d.hull,rail(s),6.11,0,11.68,4.16,span,.71)
      if(d.mid)block(d.service,rail(s)+s*2.87,4.14,0,2.15,.63,span-4.96)
    }
  }else{
    block(d.service,0,6.27,0,16.91,4.13,span,.79)
    block(ink,0,4.29,0,13.51,.83,span-4.62)
    for(const s of sides)block(d.lip,s*7.35,4.22,0,1.86,.84,span-3.47)
  }
  for(let j=0;j<count;j++){
    const l=-b+(j+.5)*pitch, direction=(j+lane)%2?1:-1
    const lit=j===(lane%2?count-1:0) || (count>=4 && j===(lane%2?0:count-1))
    block(j%2?d.p.frame:d.spine,0,2.37,l,2*a-.9,3.62,5.22,d.fine?.29:0)
    if(lit){
      const socket=direction*a*.28, lens=d.dry||d.ice?d.light:d.dim
      block(ink,socket,.774,l,18.11,1.36,3.76,d.mid?.27:0)
      block(lens,socket,.119,l,14.76,.154,1.54)
      d.g.lamp(point(socket,.025,l),lens[0],2.33)
    }
    if(!d.mid)continue
    for(const s of sides){
      block(d.lip,s*(a-3.75),2.92,l,5.67,4.13,8.4,d.fine?.58:0)
      if(d.dry){
        d.t.pipe(zinc,point(rail(s),6.05,l-.74),point(rail(s),6.05,l+.74),2.27,d.fine?16:10)
      }else if(d.ice){
        block(d.feature,rail(s),6.13,l,12.67,4.69,1.37)
      }else{
        block(d.feature,s*7.4,5.45,l,2.83,3.14,1.46)
      }
      if(d.fine){
        block(d.service,s*(a-3.72),.971,l,4.97,1.12,6.32,.26)
        for(const k of sides)block(zinc,s*(a-3.73),.46,l+2.17*k,2.05,.31,.57)
      }
    }
    // Fine strainers and thermal breaks stop short of the crossheads.
    if(!d.fine)continue
    for(const s of sides)for(const fraction of [.19,.31]){
      const at=l+s*pitch*fraction
      if(d.ice){
        for(const hand of sides)block(d.lip,rail(hand),4.17,at,10.31,.91,.8)
      }else{
        block(d.dry?d.lip:d.feature,0,3.97,at,d.dry?9.57:13.89,.93,1.44,.21)
      }
    }
  }
}

export function soffit(d:Yard, base:V[]){
  const {y,wing,bays,ends}=soffitPlan(d.theme,base)
  const plate=new Inlay(base.map(([x,,z]):Plan=>[x,z]),0)
  for(const bay of bays)well(d,wing,y,bay,plate)
  // Only the bearing strips remain at the survey floor. Closing each
  // opening at its own height avoids any overlapping ceiling polygons.
  for(const {points} of plate.cells){
    d.t.face(points.map(([x,z]):V=>[x,y,z]),d.service,down)
  }
  for(const slot of ends)outlet(d,wing,y,slot)
}
