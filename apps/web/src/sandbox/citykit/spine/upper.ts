import { type Yard, up, ink, mix } from '../../urban/admiralty/works'
import type { Use } from '../../urban/admiralty/decks'
import type { Coating, V } from '../../vessel/geometry'
import { platen, octagon, roll, type Plate } from './platen'
import { thermal } from './thermal'
import { bus } from './bus'
import { recovery } from './recovery'

export { eave } from './eaves'

/** Form a continuous recessed rain or dust channel just inboard of the
 * eave. The panel above is the lid of the wet gallery. Both triangular
 * ends are seated because the adjacent station can have another pitch. */
function drain(f: Plate,p: V,q: V,r: V,t: V,colour: Coating) {
  const {d,w}=f
  if(!d.mid) {
    d.quad(colour,p,q,r,t,up)
    return
  }
  const low=(a: V,b: V,h: number)=>{
    const v=mix(a,b,.164)
    return f.at(v[0]-f.A[0],v[2],h)
  }
  const depth=Math.min(.727,.063*Math.min(Math.abs(t[2]-p[2]),Math.abs(r[2]-q[2])))
  const edge=(a: V,b: V,s: number)=>{
    const v=low(a,b,0)
    v[2]+=s*depth
    return v
  }
  const s=Math.sign(t[2]-p[2])
  const a=edge(p,t,-s),b=edge(q,r,-s),c=edge(q,r,s),e=edge(p,t,s)
  const u=low(p,t,-depth),v=low(q,r,-depth)
  d.quad(d.spine,p,q,b,a,up)
  d.quad(ink,a,b,v,u,up)
  d.quad(d.lip,u,v,c,e,up)
  // The lifting joints between release plates are formed into a V.
  // A removable panel keeps its own two end stops and remains flush
  // under the raised service tray. Shift the aft joints by a half bay.
  const patches=Math.max(1,Math.round(w/(d.fine?24.1:42.7)))
  const half=Math.min(.467,w/patches*.026)
  let lowA=e,lowB=t
  for(let i=1;i<patches;i++) {
    const x=(i+(s>0?.29:-.19))/patches
    const axis=(a: V,b: V,sign: number)=>{
      const p=mix(a,b,x+sign*half/w)
      if(!sign)p[1]-=half*.736
      return p
    }
    const a=axis(e,c,-1),b=axis(t,r,-1),u=axis(e,c,0),v=axis(t,r,0)
    const nextA=axis(e,c,1),nextB=axis(t,r,1)
    d.quad(colour,lowA,a,b,lowB,up)
    d.quad(d.spine,a,b,v,u,up)
    d.quad(ink,u,v,nextB,nextA,up)
    d.t.face([a,u,nextA],d.p.frame,[0,0,s])
    d.t.face([b,v,nextB],d.lip,[0,0,-s])
    lowA=nextA
    lowB=nextB
  }
  d.quad(colour,lowA,c,r,lowB,up)
  d.t.face([a,e,u],d.p.frame,[1,0,0])
  d.t.face([b,c,v],d.p.frame,[-1,0,0])
}

/** Upper pressure plate. The two eave channels, clipped liner and
 * machinery share edges. No second full-size face underneath the well.
 * Keep the 0.163 m and 1.056 m original flight clearance limits. */
export function upperPlate(d: Yard,use: Use,seed: number,j: number,A: V,B: V,C: V,D: V) {
  const f=platen(d,use,seed,j,A,B,C,D)
  const {w,l,r,back,face,cut,at}=f
  const frame=use==='hangar'?d.spine:d.hull
  drain(f,A,B,at(w,back),at(0,back),frame)
  drain(f,D,C,at(w,face),at(0,face),d.hull)
  const rim=octagon(f,l,r,back,face,cut)
  const corner=[at(l,back),at(r,back),at(r,face),at(l,face)]
  d.quad(d.lip,at(0,back),corner[0],corner[3],at(0,face),up)
  d.quad(d.lip,corner[1],at(w,back),at(w,face),corner[2],up)
  for(let i=0;i<4;i++)
    d.t.face([corner[i],rim[(i*2+7)%8],rim[2*i]],frame,up)

  const seat=[at(l+cut,back+cut,-cut),at(r-cut,back+cut,-cut),
    at(r-cut,face-cut,-cut),at(l+cut,face-cut,-cut)]
  let lip=rim
  if(d.mid){
    const k=cut*.242
    lip=octagon(f,l+k,r-k,back+k,face-k,cut-(2-Math.SQRT2)*k,-k*.467)
    roll(f,rim,lip,d.lip,d.spine)
  }
  for(let i=0;i<4;i++) {
    const k=i*2,next=(i+1)%4
    d.quad(i===2?ink:d.p.frame,lip[k],lip[k+1],seat[next],seat[i],up)
    d.t.face([lip[k+1],lip[(k+2)%8],seat[next]],d.spine,up)
  }
  thermal(f)
  if(d.mid){
    bus(f)
    recovery(f)
  }
}
