import type { Yard } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { X,Y,Z, type Coating } from '../../vessel/geometry'
import { seat, coat } from '../summits/section'

export const run=[-1820,-1070] as const
export const z0=-135,hoist=-1571
export const webSteel=metal.grit(0x515858)
export const blue=metal.enamel(0x394f52)
export const armour=metal.grit(0x817e73)
export const oxide=metal.enamel(0x7b4937)
export const machined=metal.turned(0x8a8b81)
export const wear=metal.satin(0x61635f)
export const carbon=metal.carbon(0x363838)
export const soot=metal.elastic(0x181e1e)
export const brass=metal.amber(0x977241)
export const enamel=metal.ceramic(0xbbbaa9)
export const amber=metal.optic(0xf5b474)
export const white=metal.optic(0xc7d5d0)
export const steps=(d:Yard)=>d.fine?24:d.mid?16:12

/** An equal-thickness plate on the side elevation. The diagonal faces
 * follow real cuts in the web, including the return below the chord. */
export function side(d:Yard,m:Coating,x:number,w:number,points:[number,number][]) {
  const t=d.t,a=points.map(([z,y]):[number,number,number]=>[x-w/2,y,z])
  const b=points.map(([z,y]):[number,number,number]=>[x+w/2,y,z])
  t.face(a,m,[-1,0,0]);t.face(b,m,X)
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length
    const dy=a[j][1]-a[i][1],dz=a[j][2]-a[i][2]
    t.face([a[i],a[j],b[j],b[i]],dz>0?carbon:wear,[0,-dz,dy])
  }
}

// Round stock only appears on wheels, shafts, bearings and rope.
export function wheel(d:Yard,x:number,y:number,z:number,r:number,alongX:boolean,paint:Coating) {
  const n=steps(d)
  const ox=alongX?X:Z,oy=alongX?Y:X,oz=alongX?Z:Y
  const face=(m:Coating,p:[number,number][])=>d.t.turn(m,[x,y,z],p,n,[ox,oy,oz])
  const a=r*.64,b=r*.51
  face(paint,[[-a,0],[-a,r*1.135],[-b,r*1.135],[-b,r],[b,r],[b,r*1.135],[a,r*1.135],[a,0]])
  face(wear,[[-a-1.22,0],[-a-1.22,r*.417],[a+1.22,r*.417],[a+1.22,0]])
  if(!d.mid)return
  for(const s of [-1,1]){
    const t=(a+1.12)*s,u=(a+1.39)*s
    face(machined,[[Math.min(t,u),0],[Math.min(t,u),r*.34],[Math.max(t,u),r*.34],[Math.max(t,u),0]])
  }
}

export function walk(d:Yard,l:number,r:number,y:number,z:number,s:number) {
  const a=z+s*1.31
  seat(d,carbon,[l,r,y-.56,y+.04,z-1.62,z+1.62],.46)
  if(!d.mid)return
  seat(d,wear,[l+.18,r-.18,y+.01,y+.27,a-.162,a+.162])
  const n=Math.ceil((r-l-1.2)/(d.fine?4.63:8.2))
  for(let i=0;i<=n;i++){
    const x=l+.6+i*(r-l-1.2)/n
    seat(d,i%9===0?brass:wear,[x-.084,x+.084,y+.18,y+1.37,a-.091,a+.091])
  }
  for(const h of d.fine?[.76,1.35]:[1.35])
    seat(d,machined,[l+.374,r-.374,y+h-.069,y+h+.069,a-.077,a+.077])
}

export function studs(d:Yard,x:number,y:number,z:number,w:number,h:number) {
  if(!d.fine)return
  for(const a of [-1,1])for(const b of [-1,1]){
    const p=x+a*w/2,q=y+b*h/2
    coat(d,machined,[p-.36,p+.36,q-.37,q+.37,z-.19,z+.31],.148)
  }
}
