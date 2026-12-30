import { metal } from '../../port/metalwork'
import { type Yard, ruby } from '../../urban/admiralty/works'
import { type Coating, type V, X, Y, Z, cross, sub, mul } from '../../vessel/geometry'
import { basalt, coat, seal, seat, trench } from './section'

// Sintered oxide, iron scale and oil-black enamel. Reserve the warm
// high-luminance material for the reveal beneath the refractory blocks.
export const brick=metal.grit(0x795347)
export const fired=metal.grit(0x684136)
export const slag=metal.grit(0x463e38)
export const oil=metal.enamel(0x263e43)
export const bloom=metal.satin(0x69594f)
export const alloy=metal.satin(0x90877d)
export const binder=metal.ceramic(0xada79b)
export const warm=metal.optic(0xdf9056)
export const ember=metal.optic(0x955138)

export function warning(d:Yard,x:number,z:number,y:number,h:number,r:number) {
  const cap=y+h
  const part=(m:Coating,a:number,b:number,k:number)=>
    seat(d,m,[x-k*r,x+k*r,a,b,z-k*r,z+k*r],k*r*.34)
  part(d.service,y,cap-r*1.38,.68)
  part(seal,cap-r*1.57,cap-r*1.02,.93)
  part(ruby,cap-r*1.08,cap,1)
  part(ruby,cap-.03,cap+.074,.73)
  d.g.lamp([x,cap-r*.49,z],0xff3721,Math.max(3,r*5),1)
}

/** A closed armour casting with a genuine return around the nose. The
 * bevel lies in the plate, not over the next floor. Rear-facing plates
 * are cut from the same geometry. */
export function casting(d:Yard,m:Coating,x:number,b:number,h:number,w:number,
    back:number,front:number,k:number,bevel:number) {
  const s=front>back?1:-1
  const row=(z:number,e:number):V[]=>{
    const a=x-w*.5+e,c=x+w*.5-e,t=k-(2-Math.SQRT2)*e,y=b+e,u=h-e
    return [[a+t,y,z],[c-t,y,z],[c,y+t,z],[c,u-t,z],[c-t,u,z],[a+t,u,z],[a,u-t,z],[a,y+t,z]]
  }
  const rear=row(back,0),rim=row(front-s*bevel,0),lid=row(front,bevel)
  d.t.face(rear,trench,mul(Z,-s))
  d.t.face(lid,m,mul(Z,s))
  for(let i=0;i<8;i++){
    const j=(i+1)%8,n=cross(sub(rear[j],rear[i]),Z)
    d.t.face([rear[i],rear[j],rim[j],rim[i]],i===0?seal:i===4?alloy:basalt,n)
    d.t.face([rim[i],rim[j],lid[j],lid[i]],i===4?alloy:i===0?slag:d.lip,n)
  }
}

// A refractory stave backed by a forced-air channel. Narrow exposed
// seams are in the undercut, screened from the approach by the face.
export function refractory(d:Yard,x:number,b:number,h:number,w:number,v:number,z:number,
    phase:number,hot:boolean) {
  const k=Math.min(w*.19,6.4)
  casting(d,oil,x,b,h,w,v,z-4.2,k,1.31)
  const a=w*.355
  let lo=b+3
  const n=Math.max(2,Math.round((h-b)/46))
  const pitch=(h-b-6)/n
  for(let i=0;i<n;i++){
    const top=lo+pitch-1.53
    const m=(i+phase)%3===1?fired:brick
    coat(d,hot&&i%3===0?warm:ember,[x-a,x+a,top-1.2,top+1.17,z-4.39,z-2.89])
    if(d.mid)casting(d,m,x,lo,top,w-5.83,z-4.57,z,k*.73,.76)
    else coat(d,m,[x-w*.5+2.92,x+w*.5-2.92,lo,top,z-4.57,z],k*.73)
    if(d.fine){
      const q=x+((phase+i)%2===0?1:-1)*a*.69
      coat(d,slag,[q-1.51,q+1.51,lo+3.57,top-3.57,z-.17,z+.58],.83)
      for(const y of [lo+6.5,top-6.5])
        coat(d,bloom,[q-1.12,q+1.12,y-.79,y+.79,z+.43,z+.79],.27)
    }
    lo+=pitch
  }
}

// Straight return pipes with split retaining bands and a common cleat.
// The shell and the wall are already rooted in the building.
export function feed(d:Yard,x:number,z:number,a:number,b:number,r:number,m:Coating,wall:number) {
  const t=d.t,n=d.fine?24:d.mid?18:12
  t.pipe(m,[x,a,z],[x,b,z],r,n)
  const count=Math.max(2,Math.round((b-a)/62))
  for(let i=0;i<=count;i++){
    const y=a+4.5+i*(b-a-9)/count
    const lo=Math.min(wall,z),hi=Math.max(wall,z)
    coat(d,trench,[x-1.31*r,x+1.31*r,y-2.91,y+2.91,lo-.31,hi+.31],.74)
    if(d.mid||i===0||i===count){
      t.pipe(bloom,[x,y-1.48,z],[x,y+1.48,z],r+.82,n)
      if(!d.fine)continue
      t.pipe(alloy,[x,y-.67,z],[x,y+.37,z],r+.94,n)
    }
  }
}

// Surface-mounted induction contacts on the inner faces of the tracks.
// A cooling slit runs through the copper, the central pole is unpainted.
export function shoe(d:Yard,x:number,s:number,y:number,z:number,span:number,hot:boolean) {
  const side=(m:Coating,a:number,b:number,w:number,h:number,clip:number,dz=0)=>{
    const u=x+s*a,v=x+s*b
    d.t.loft(m,[[Math.min(u,v),h/2,w/2,clip],[Math.max(u,v),h/2,w/2,clip]],[0,y,z+dz],[X,Y,Z])
  }
  side(basalt,-1.61,6.63,span,31.86,5.61)
  side(oil,6.32,9.04,span-4.12,26,4.23)
  side(hot?warm:ember,8.73,9.83,span-9,15.53,2.3)
  side(bloom,9.48,10.81,span-14,13.26,2.41)
  if(!d.mid)return
  for(const k of [-1,1]){
    const j=k*(span*.5-6.87)
    side(d.lip,8.89,11.08,2.27,19.18,.84,j)
    if(d.fine)side(alloy,10.87,11.48,.91,12.5,.3,j)
  }
}
