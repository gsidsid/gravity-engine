import { type Yard, ink } from '../../../urban/admiralty/works'
import { inscription } from '../../../urban/estates/front'
import { type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { slab, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import type { LocalPad } from './locations'

export const pearl=metal.optic(0xe7f6f0)
export const amber=metal.optic(0xffbd64)
export const cyan=metal.optic(0x79e6eb)
export const letters=metal.carbon(0x16232c)
export const rail=metal.enamel(0x145461)
export const air=metal.enamel(0x835332)
export const hands=[-1,1] as const

// Raised lightbox letters. The returns go through the diffuser, the
// front faces sit 45 mm proud of it. Keep flight signs at every LOD.
export function lettering(d:Yard,text:string,x:number,y:number,z:number,w:number,h:number,m:Coating=pearl) {
  inscription(d.g,text,[x,y,z+.021],w,h,m,true,true,.024)
}

// The estate lettering alphabet has no numerals. Give the actual radio
// suffix and the metro line a single digit with the same cap height.
export function digit(d:Yard,n:number,x:number,y:number,z:number,h:number,m:Coating){
  const bar=(u:number,v:number,w:number,k:number)=>
    d.box(m,x+u*h,y+v*h,z+.012,w*h,k*h,.09)
  if(n===1){
    bar(.051,0,.147,.934)
    bar(-.102,.352,.159,.125)
    return
  }
  for(const v of [-.402,0,.402])bar(0,v,.649,.131)
  bar(.252,.202,.145,.269)
  bar(n===2?-.252:.252,-.202,.145,.269)
}

// Two distinct destinations. Behind the full designator the black
// field and coloured code tile are separate machined plates.
export function destination(d:Yard,id:string,x:number,y:number,z:number,w:number,h:number){
  const metro=id==='P1',s=metro?-1:1,u=x+s*w*.292
  slab(d,[x,y,w,h,h*.146],z-.199,z+.27,ink,.113,d.lip)
  const width=w*.347
  d.box(metro?rail:air,u,y,z+.268,width,h*.862,.118)
  lettering(d,metro?'METRO':'STAND',x-s*w*.175,y,z+.27,w*.511,h*.746)
  const prefix=id.slice(0,-1),height=Math.min(h*.694,width/(metro?1.78:2.737))
  const tone=metro?cyan:amber
  lettering(d,prefix,u-height*.405,y,z+.327,width*.656,height,tone)
  digit(d,Number(id.slice(-1)),u+(metro?.433:prefix==='FI'?.564:.878)*height,y,z+.327,height,tone)
}

// A punched directional arrow has fixed handedness on either return.
export function arrow(d:Yard,x:number,y:number,z:number,h:number,side:1|-1,m:Coating) {
  const tip=x+side*.439*h
  d.box(m,x-side*.022*h,y,z+.023,.837*h,.154*h,.108)
  for(const k of hands)d.t.beam(m,[tip-side*.354*h,y+k*.355*h,z+.044+k*.012],
    [tip-side*.018*h,y+k*.019*h,z+.044+k*.012],.16*h,.126)
}

export function placard(d:Yard,text:string,x:number,y:number,z:number,w:number,h:number,m:Coating=pearl){
  slab(d,[x,y,w,h,h*.149],z-.126,z+.168,letters,.047)
  lettering(d,text,x,y,z+.168,w*.883,h*.672,m)
}

// Read along the aisle. +Z reaches airside, -Z reaches the lifts.
// Rotate both the signs and the arrows when approaching from the east.
export function branch(d:Yard,p:LocalPad,e:number){
  const {x,y,id}=p,z=e-31.037
  for(const s of hands){
    const a=x+s*16.622,q=returnWall(d,a,z,s)
    const h=y+(d.dry?6.896:d.ice?7.548:8.281)
    q.box(d.service,0,h,0,13.217,2.196,.818)
    q.box(ink,0,h,.395,12.836,1.941,.189)
    q.box(d.lip,0,h+1.057,.096,13.37,.24,1.147)
    for(const k of hands){
      const u=-k*s,dir=k>0?id:'P1'
      q.box(weld,u*4.29,(h+y+18.53)/2,0,.259,y+17.42-h,.283)
      q.box(d.lip,u*4.29,h+1.387,.069,.65,.853,.516)
      q.box(k>0?amber:cyan,3.165*u,h-.971,.407,5.999,.088,.188)
      destination(q,dir,u*2.852,h,.494,5.018,1.33)
      arrow(q,u*5.871,h,.49,.796,u>0?1:-1,k>0?amber:cyan)
    }
  }
}
