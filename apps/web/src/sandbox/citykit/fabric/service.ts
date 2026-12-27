import { shop, tray } from '../crown/shop.ts'
import type { Drawing } from '../../urban/estates/drawing'
import type { fabrication } from '../../urban/estates/terraces'
import type { Coating, V, Axes } from '../../vessel/geometry'
import { Y, sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'

export type Plot = ReturnType<typeof fabrication>
export type Run = [x:number, z:number]
export const pair = [-1,1]
export const iron = metal.carbon(0x393f42)
export const boot = metal.elastic(0x232629)
export const ash = metal.grit(0x696560)
export const sill = metal.satin(0x736f68)
export const lead = metal.enamel(0x555c5a)
export const oxide = metal.enamel(0x884432)
export const copper = metal.satin(0x87634b)
export const zincCoat = metal.turned(0x959791)
export const chalk = metal.ceramic(0xbbb3a2)
export const lamp = metal.optic(0xffcf8a)
export const brass = metal.amber(0xb98846)

export function rig(s:Drawing, f:Plot, h:number) {
  const {point:P,block,press,length,width}=f
  const t=s.g.g
  const origin=P(0,0,0)
  const vector=(x:number,y:number,z:number)=>sub(P(x,y,z),origin)
  const up:Axes=[Y,vector(0,0,1),vector(1,0,0)]
  const shell = s.cold?metal.ceramic(0x9ba7ac):s.hot?metal.enamel(0x795345):metal.enamel(0x566b65)
  const roof = s.cold?metal.grit(0x79828b):s.hot?metal.grit(0x887663):metal.satin(0x687b79)
  const pipe = s.cold?metal.enamel(0x536774):s.hot?metal.enamel(0x824f37):metal.satin(0x727f7d)
  const caution = s.cold?oxide:s.hot?brass:metal.amber(0xb47536)
  const near=s.near, mid=!!s.lod
  // One cut length for both arms of each corner. A folded cap uses
  // equal rise and setback, independent of the aspect of the cabinet.
  const casework=(stock:Coating,x:number,z:number,w:number,d:number,
                  lo:number,hi:number,cut:number,lip=0) => {
    const k=Math.min(cut,w*.42,d*.42)
    const r=mid?Math.min(lip,k*.61,(hi-lo)*.41):0
    const sections:[number,number,number,number][]=[[lo,d*.5,w*.5,k],[hi-r,d*.5,w*.5,k]]
    if(r)sections.push([hi,d*.5-r,w*.5-r,k-r*(2-Math.SQRT2)])
    t.loft(stock,sections,P(x,0,z),up)
  }
  const line=(m:Coating,p:V,q:V,r:number,w=r)=>t.beam(m,P(...p),P(...q),r,w)
  const bolt=(x:number,z:number,y:number,r=.04)=>t.pipe(sill,P(x,y-.027,z),P(x,y+r*.71,z),r,6)
  return {s,h,shop:shop(s,f,h),P,vector,t,up,block,press,length,width,hot:s.hot,cold:s.cold,near,mid,shell,roof,pipe,
     caution, casework,line,bolt}
}
export type Rig=ReturnType<typeof rig>

// A single folded steel trunk, including the sides at each 45 degree
// deflection. Joints are shared section cuts rather than intersecting
// box ends. Both ends enter the equipment casing.
export function trunk(d:Rig, m:Coating, run:Run[], y:number, w:number, h:number) {
  const {t,P,vector}=d
  const dirs=run.slice(1).map(([x,z],i):Run=>{
    const a=x-run[i][0], b=z-run[i][1], r=Math.hypot(a,b)
    return [a/r,b/r]
  })
  tray(d.shop,m,y-h*.5,run,w,h)
  if(!d.mid)return
  for(let i=0;i<dirs.length;i++) {
    const [u,v]=dirs[i]
    const [x,z]=run[i]
    const length=Math.hypot(x-run[i+1][0],z-run[i+1][1])
    if(length<w*1.56)continue
    const count=d.near?Math.max(1,Math.ceil(length/1.68)):1
    for(let k=0;k<count;k++){
      const q=length*(k+.5)/count
      const p=P(x+u*q,y,z+v*q)
      t.box(k%3?iron:sill,p,[.105,h+.073,w+.086],0,[vector(u,0,v),Y,vector(-v,0,u)])
    }
  }
}

// A guarded inspection edge. Square galvanised standards, slotted
// kick rail, high-visibility removable section at one end.
export function guard(d:Rig,from:Run,to:Run,y=0) {
  if(!d.mid)return
  const {P,t,near,block}=d
  const [x,z]=from, u=to[0]-x, v=to[1]-z
  const length=Math.hypot(u,v),n=Math.max(1,Math.ceil(length/(near?2.17:3.24)))
  const pin=(a:number,b:number)=>P(x+u*a,y+b,z+v*a)
  for(let j=0;j<=n;j++){
    const a=j/n
    t.beam(iron,pin(a,near?.041:0),pin(a,1.076),.08,.08)
    if(near)block(sill,x+u*a,y+.053,z+v*a,.198,.106,.213)
  }
  t.beam(d.shell,pin(0,1.066),pin(1,1.066),.091,.099)
  if(near)t.beam(sill,pin(0,.569),pin(1,.569),.044,.058)
  t.beam(iron,pin(0,.105),pin(1,.105),.151,.064)
  t.beam(d.caution,pin(.056,1.07),pin(Math.min(.46,.055+1.47/length),1.07),.107,.113)
}
