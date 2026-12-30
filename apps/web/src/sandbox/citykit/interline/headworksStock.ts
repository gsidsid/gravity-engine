import type { V, Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { cast, lamp, slab } from '../fabric/armour'
import { hands, steel } from './section'

export const chalk=metal.grit(0xc0c3b7)
export const slate=metal.grit(0x5a6765)
export const seal=metal.enamel(0x22514e)
export const icebox=metal.ceramic(0xc1c9c6)
export const basalt=metal.carbon(0x3e4950)
export const fluorine=metal.optic(0x90d6f0)
export const rust=metal.enamel(0x913f29)
export const sand=metal.enamel(0xc07e38)
export const brass=metal.turned(0xa57041)
export const rope=metal.cord(0x424545)

// A sheathed bar with an enlarged ferrule embedded in each support.
export function tendon(d:Yard,a:V,b:V,r:number,m:Coating=rope){
  const {t,mid,fine}=d
  t.pipe(m,a,b,r,fine?10:6)
  if(!mid)return
  const portion=Math.min(.17,4.7*r/Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]))
  const at=(u:number):V=>[a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1]),a[2]+u*(b[2]-a[2])]
  for(const i of [0,1]){
    const f=i?-portion:portion
    t.pipe(steel,at(i+.081*f),at(i+.976*f),1.76*r,8,1.27*r)
    if(fine)t.pipe(d.feature,at(i+.634*f),at(i+.812*f),1.54*r,10)
  }
}

// The hub penetrates the face it is bolted to. The fasteners sit on the
// annular band outside the axle and remain visible from the roadway.
export function bearing(d:Yard,x:number,y:number,z:number,r:number,m:Coating=d.lip) {
  const {t,mid,fine}=d
  const stem=(a:number,b:number,w:number,f:Coating,n:number)=>
    t.pipe(f,[x,y,z+a*r],[x,y,z+b*r],r*w,n)
  const n=fine?20:mid?12:8
  stem(-.37,.253,1,m,n)
  stem(.226,.446,.717,cast,n)
  if(!mid)return
  stem(.408,.529,.531,zinc,n)
  stem(.49,.623,.273,steel,8)
  if(fine)for(let j=0;j<8;j++){
    const a=(j+.5)*Math.PI/4,u=x+.852*r*Math.cos(a),v=y+.852*r*Math.sin(a)
    t.pipe(zinc,[u,v,z+.218*r],[u,v,z+.326*r],r*.076,6)
  }
}

// A recessed watch room. The opening, bars and underside light share
// the host face datum even on a rotated or mirrored return.
export function watch(d:Yard,x:number,y:number,z:number,w:number,h:number,n:number){
  const {box,mid,fine}=d
  const k=Math.min(w/3,h)
  slab(d,[x,y,w,h,.183*k],z-.186*k,z+.126*k,rib,.047*k)
  box(d.sheen,x,y,z+.138*k,w-.456*k,h-.328*k,.087*k)
  box(d.lip,x,y+.47*h,z+.147*k,w+.044*k,k*.158,k*.467)
  if(!mid)return
  for(let i=1;i<n;i++){
    const q=x+(w-.473*k)*(i/n-.5)
    box(i%3?steel:d.hull,q,y,z+.198*k,i%3?.047*k:.138*k,h-.141*k,.208*k)
  }
  for(const s of hands){
    box(ink,x+s*w*.224,y-.422*h,z+.177*k,w*.395,.123*k,.199*k)
    if(fine)box(s<0?lamp:d.light,x+s*w*.224,y-.425*h,z+.284*k,w*.348,.044*k,.066*k)
  }
}
