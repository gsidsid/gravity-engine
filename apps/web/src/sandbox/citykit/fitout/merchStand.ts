import type { V, Coating } from '../../vessel/geometry'
import { X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Site } from '../../urban/fronts/site'

export const leather=metal.grit(0x75482e),charcoal=metal.carbon(0x2c3130)
export const ochre=metal.enamel(0xa96331),cord=metal.cord(0x80694a),edge=metal.satin(0xa29c89)
export const teal=metal.enamel(0x306967),ivory=metal.ceramic(0xddd4b6),tin=metal.satin(0x838885)
export const felt=metal.cord(0x4e6260),iron=metal.carbon(0x3d4344),rubber=metal.elastic(0x1b1f21)
export const honey=metal.turned(0xb68a4e),ink=metal.enamel(0x45516b),wine=metal.grit(0x793c2e)
export const sizes=[-1,1] as const

// Work in the opening of the real shop. x is measured from its middle,
// y from the sill, z remains the street datum. Restrict the counter to
// the return behind the jambs and leave the walking strip untouched.
export function stand(b:Site,x0:number,y0:number,w:number){
  const {id,t,dry,ice}=b
  const at=(x:number,y:number,z:number):V=>[x0+x,y0+y,z]
  const box=(m:Coating,x:number,y:number,z:number,u:number,h:number,d:number)=>
    t.box(m,at(x,y,z),[u,h,d])
  type Cut=[length:number,radius:number]
  const round=(m:Coating,x:number,y:number,z:number,rows:Cut[],n=12)=>
    t.turn(m,at(x,y,z),rows,n,[Y,Z,X])
  const face=(m:Coating,x:number,y:number,z:number,rows:Cut[],n=16)=>
    t.turn(m,at(x,y,z),rows,n,[Z,X,Y])
  const pipe=(m:Coating,a:V,c:V,r:number,n=8)=>
    t.pipe(m,at(...a),at(...c),r,n)
  const frame=ice?tin:dry?leather:iron
  const paint=ice?ivory:dry?ochre:teal
  // The shop floor plan uses these exact two centres for the passage
  // and street fronts, respectively. Two branches of one shop can stock
  // different articles under their already issued fascia.
  const hall=Math.abs(Math.abs(x0)-.174*(b.front-b.back))<.0001
  const seed=(hall?17:0)+id*3+(x0>0?1:0)
  return {b,id,t,dry,ice,hall,seed,w,at,box,round,face,pipe,paint,frame}
}
export type Stand=ReturnType<typeof stand>

// A plank or stainless worktop sits on a recessed toe and separately
// hung drawers. A continuous frame behind the drawers catches the legs
// of a rack. No emissive tags are added to the existing lighting circuit.
export function worktop(q:Stand,h:number,count:number,top:Coating){
  const {box,frame,w,seed}=q
  box(charcoal,0,.057,-.909,w-.18,.149,.899)
  box(frame,0,(h+.05)/2,-.936,w-.086,h-.158,1.037)
  box(top,0,h-.056,-.906,w,.112,1.123)
  const step=(w-.178)/count
  for(let i=0;i<count;i++){
    const x=(i+.5-count*.5)*step
    const slab=(i+seed)%4===2?charcoal:frame
    box(slab,x,(h+.011)*.5,-.412,step-.028,Math.max(.059,h-.298),.041)
    if(h>.417){
      box(rubber,x,h-.217,-.386,.314,.089,.019)
      box(edge,x,h-.206,-.372,.247,.021,.034)
    }
  }
  box(iron,0,h-.077,-.347,w-.054,.031,.024)
}

// Split back uprights. The rail enters the top of the case and the
// feet enter the work surface, so a hanging rack has an actual load path.
export function rack(q:Stand,base:number,top:number,width:number,z:number){
  const {box,frame}=q
  for(const s of sizes) {
    box(frame,s*width*.5,(top+base)/2,z,.074,top-base+.038,.101)
    box(charcoal,s*width*.5,base+.031,z,.122,.094,.166)
  }
  box(frame,0,top,z,width+.113,.067,.109)
}

export function card(q:Stand,x:number,y:number,z:number,colour:Coating){
  q.box(iron,x,y,z,.173,.082,.032)
  q.box(colour,x,y,z+.016,.154,.062,.008)
  q.box(charcoal,x-.02,y+.006,z+.02,.084,.011,.005)
}
