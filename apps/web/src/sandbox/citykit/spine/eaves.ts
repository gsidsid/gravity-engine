import type { Coating, V } from '../../vessel/geometry'
import type { Use } from '../../urban/admiralty/decks'
import { type Yard, distance, ink, mix } from '../../urban/admiralty/works'

/** The last 45° change of plane over the occupied gallery. Tapered
 * plates end on a deep folded seam. Both the roof and the fascia retain
 * their exact exterior bearing, including at the two vertical end caps. */
export function eave(d: Yard,use: Use,seed: number,j: number,s: number,
  A: V,B: V,C: V,D: V,end=false) {
  const {mid,fine,ice,dry}=d
  const n: V=end?[s,0,0]:[0,1,s]
  const long=distance(A,B),short=distance(C,D)
  const key=seed+j+(s<0?7:4)
  const span=Math.min(long,short)
  const rise=Math.min(D[1]-A[1],C[1]-B[1])
  const pitch=dry?(use==='hangar'?29:25):ice?36:43
  const count=Math.max(1,Math.round(span/(mid?pitch:62)))
  const inset=(p: V,q: number): V=>end?[p[0]-s*q,p[1],p[2]]:[p[0],p[1],p[2]-s*q]
  const depth=Math.min(.81,.143*rise)
  const kick=Math.min(.264/count,rise*.892/span)
  const shift=(i: number)=>i===0||i===count?0:((i+key)%2?kick:-kick)*.5
  const edge=(i: number,h: number,a=0)=>{
    const u=i/count,v=shift(i)
    return mix(mix(A,B,u-v+a/long),mix(D,C,u+v+a/short),h)
  }
  // A rebate with an uninterrupted landing at either end. Slab thickness
  // changes between stations, so the lips are offset in metres.
  const seam=mid?depth*.944:0
  const hinted: V=end?[0,0,1]:[1,0,0]
  const reverse: V=[-hinted[0],0,-hinted[2]]
  const outward: V=end?[0,1,0]:[0,1,-s]
  const lower: V=[0,-1,end?0:s]
  for(let i=0;i<count;i++) {
    const a=i>0?seam:0,b=i+1===count?0:-seam
    const p=edge(i,0,a),q=edge(i+1,0,b),r=edge(i+1,1,b),t=edge(i,1,a)
    const metal=(key+i)%4===0?d.spine:d.lip
    if (mid&&i>0) {
      const x=edge(i,0,-seam),y=edge(i,1,-seam)
      const u=inset(edge(i,0),depth),v=inset(edge(i,1),depth)
      // An open V in section. The end triangles close the seam in the
      // exterior skin where it meets the cap and lower flashing.
      d.quad(d.p.frame,x,y,v,u,hinted)
      d.quad(ink,u,v,t,p,reverse)
      d.t.face([x,p,u],d.spine,outward)
      d.t.face([y,v,t],d.lip,lower)
    }
    if(!mid||rise<2.13||((key+i)%3!==0&&count>1)) {
      d.quad(metal,p,q,r,t,n)
      continue
    }
    // Relief opening in one service panel. The shadow comes from the
    // returned reveal and real folded blades rather than a bright decal.
    const at=(x: number,h: number,z=0)=>inset(mix(mix(p,q,x),mix(t,r,x),h),z)
    const w=ice?.484:dry?.763:.626
    const l=(1-w)*((key+i)%2?.236:.764),u=l+w
    const lo=ice?.413:.192,top=dry?.804:.832
    const rim=[at(l,lo),at(u,lo),at(u,top),at(l,top)]
    const plate=[p,q,r,t]
    const gx=Math.min(.057,depth/(span/count)),gy=.117
    const well=(x: number,y: number,h=depth)=>at(l+gx+(w-2*gx)*x,lo+gy+(top-lo-2*gy)*y,h)
    const base=[well(0,0),well(1,0),well(1,1),well(0,1)]
    for(let v=0;v<4;v++) {
      const k=(v+1)%4
      d.quad(metal,plate[v],plate[k],rim[k],rim[v],n)
      d.quad(v===0?d.spine:ink,rim[v],rim[k],base[k],base[v],n)
    }
    const paint: Coating=use==='platform'?d.service:d.p.dark
    d.t.face(base,paint,n)
    const num=fine&&rise>5.8?3:1
    for(let k=0;k<num;k++) {
      const y=(k+.623)/num,h=(k+.317)/num
      const forward=depth*.384
      const left=well(0,h,forward),right=well(1,h,forward)
      d.quad(ice?d.alum:d.lip,well(0,y),well(1,y),right,left,n)
      if(!fine)continue
      d.quad(d.spine,left,right,well(1,h),well(0,h),lower)
      d.t.face([well(0,y),left,well(0,h)],ink,reverse)
      d.t.face([well(1,y),right,well(1,h)],ink,hinted)
    }
  }
}
