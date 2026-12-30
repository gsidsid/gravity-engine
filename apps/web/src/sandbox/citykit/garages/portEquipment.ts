import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { captive, metal, milled } from '../../port/metalwork'
import { X,Y,Z,type V,type Coating } from '../../vessel/geometry'
import { fastCharge, salesMark } from '../mobility/marques/registry'
import { signature } from '../merchants/lettering'

export const both=[-1,1] as const
export const gun=metal.carbon(0x292e2d),seal=metal.elastic(0x171c1d),nickel=metal.turned(0xb7b6a4)
export const concrete=metal.grit(0x6b685e),steel=metal.satin(0x5b6566),flax=metal.ceramic(0xc9c1a9)
export const black=metal.glass(0x1b292f),brass=metal.turned(0xa38154),ash=metal.grit(0x494d49)
export const yellow=metal.amber(0xcf8225),running=metal.optic(0x9dc293)
export const lamp=metal.optic(0xe8cf9b),cold=metal.optic(0x91cfd8)

export function equipment(g:Works,theme:PortTheme,level:number){
  const t=g.g,fine=level>1,mid=level>0
  const ice=theme==='ice',dust=theme==='badlands'
  const brand=salesMark(theme,fastCharge(theme))
  const coat=metal.enamel(ice?0xb5c0c1:dust?0x975335:0x685450)
  const dye=metal.enamel(brand.ground)
  const indicator=metal.optic(brand.ink)
  // Plates, presses and lenses facing the road are specified by the
  // finished front plane. Outside reveals get real chamfers at 45°.
  function box(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0){
    t.box(m,[x,y,z],[w,h,d],mid?r:0)
  }
  function panel(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0){
    if(r>0&&fine)milled(t,m,[x,y,z-d*.5],w,h,d,r,Math.min(.012,r*.38,d*.21),3)
    else box(m,x,y,z-d*.5,w,h,d)
  }
  function emblem(mode:'seal'|'name'|'signature',x:number,y:number,z:number,w:number,h:number,m:Coating,n:V=Z){
    signature(g,brand,[x,y,z],w,h,.072,mid?1:0,mode,n,m)
  }
  function nut(x:number,y:number,z:number,d=.058){
    if(fine)captive(t,[x,y,z],d,false)
  }
  // Shutter guides, removable fascia, lock bar and two wet-rated
  // service switches. All details assemble toward +Z.
  function bay(x:number,y:number,z:number,w:number,h:number,id:number){
    panel(gun,x,y+h*.5,z,w,h,.326)
    panel(id%2?dye:steel,x,y+h*.51,z+.068,w-.179,h-.29,.104)
    panel(coat,x,y+h-.211,z+.141,w-.113,.274,.121,.041)
    if(!mid)return
    for(const k of both){
      panel(nickel,x+k*(w*.5-.17),y+h*.5,z+.118,.076,h-.292,.158)
      panel(seal,x+k*(w*.5-.31),y+h*.44,z+.092,.154,.585,.098)
    }
    const n=fine?13:5
    for(let i=0;i<n;i++)
      panel(i===0?ash:id%2?steel:concrete,x,y+.344+(h-.837)*(i+.5)/n,z+.12,
        w-.47,(h-.837)/n*.73,.114)
    panel(seal,x,y+.264,z+.143,w-.336,.147,.137)
    panel(steel,x,y+.286,z+.169,w-.393,.047,.062)
    if(!fine)return
    for(const k of both){
      const a=x+k*(w*.5-.109)
      for(let j=0;j<4;j++)nut(a,y+.379+(h-.894)*j/3,z+.061)
    }
    panel(gun,x+.169-w*.5,y+1.21,z+.213,.173,.388,.24,.019)
    panel(black,x+.169-w*.5,y+1.235,z+.229,.123,.151,.028,.013)
    panel(id%3===1?yellow:indicator,x+.169-w*.5,y+1.11,z+.235,.092,.023,.033)
    for(let j=0;j<3;j++)panel(id%3===j?indicator:gun,x+w*.5-.35-j*.194,y+h-.204,z+.155,.143,.051,.033)
  }
  function barrel(m:Coating,x:number,y:number,z:number,r:number,h:number){
    const a=Math.min(.129,r*.16)
    t.turn(m,[x,y,z],[[0,0],[0,r-a],[a,r],[h-2*a,r],[h-a,r-.106*a],[h,r-a],[h,0]],fine?32:mid?16:10,[Y,Z,X])
    if(mid)for(const q of [.163,.759])t.turn(steel,[x,y+h*q,z],
      [[-.073,r-.017],[-.06,r+.039],[.048,r+.039],[.061,r-.012]],fine?32:16,[Y,Z,X])
  }
  function fan(x:number,y:number,z:number,r:number){
    const n=fine?28:mid?16:10
    t.turn(steel,[x,y,z],[[-.277,0],[-.277,r-.082],[-.185,r],[.164,r],[.206,r-.054],[.206,r-.121],[.104,r-.156]],n,[Y,Z,X])
    t.turn(seal,[x,y,z],[[-.153,r-.114],[-.083,r-.164],[-.083,0]],n,[Y,Z,X])
    t.turn(coat,[x,y,z],[[-.12,.158],[-.033,.241],[.115,.241],[.131,.189],[.131,0]],n,[Y,Z,X])
    if(!mid)return
    for(let i=0;i<9;i++){
      const q=i*Math.PI*2/9
      const p=(a:number,b:number,c:number):V=>[x+Math.sin(q)*a+Math.cos(q)*b,y+c,z+Math.cos(q)*a-Math.sin(q)*b]
      t.beam(i%3===1?steel:ash,p(.18,0,.012),p(r-.229,.141,.04),.117,.214,.014)
    }
    if(fine)for(let i=-5;i<=5;i++){
      const a=(r-.072)*i/6,l=Math.sqrt((r-.071)**2-a*a)
      t.pipe(nickel,[x+a,y+.21,z-l],[x+a,y+.21,z+l],.016,7)
    }
  }
  return {g,t,mid,fine,ice,dust,coat,dye,indicator,box,panel,emblem,nut,bay,barrel,fan}
}
export type Equipment=ReturnType<typeof equipment>
