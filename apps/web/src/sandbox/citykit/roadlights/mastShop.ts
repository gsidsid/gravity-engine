import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import { X, Y, Z, type V, type Coating } from '../../vessel/geometry'
import { stock } from '../../urban/terminal/profiles'
import { high, low } from './survey'

export const steel=metal.satin(0x7e8685)
export const edge=metal.turned(0xa2aca9)
export const dark=metal.elastic(0x172023)
export const mill=metal.carbon(0x343b3c)
export const oxide=metal.enamel(0x9b4629)
export const salt=metal.ceramic(0x9aa7ad)
export const silver=metal.stripe(0xd3d9cb)
export const caution=metal.stripe(0xe1ad48)

export function works(g:Works,theme:PortTheme,lod:number,underpass:boolean){
  const t=g.g,h=underpass?low:high,p=stock[theme],near=lod===2
  const ice=theme==='ice',dry=theme==='badlands'
  const band=ice?oxide:dry?silver:caution
  const lens=metal.optic(ice?0xffdea5:dry?0xffe1b6:0xe0f4ef)
  // Dimensioned ranges let the three frame families share cartridge
  // and keeper seats while the structure above them remains independent.
  function pillar(m:Coating,x:number,y:number,top:number,w:number,d:number,k:number){
    if(!lod)t.box(m,[x,(top+y)*.5,0],[w,top-y,d])
    else t.loft(m,[[y,w*.5,d*.5,k],[top,w*.5,d*.5,k]],[x,0,0],[Y,X,Z])
  }
  function boom(m:Coating,side:number,x:number,drop:number,z:number,end:number,w:number,b:number,k:number){
    const a:V=[0,0,side]
    if(!lod)t.box(m,[x,h-drop,(z+end)*.5*side],[w,b,end-z])
    else t.loft(m,[[z,w*.5,b*.5,k],[end,w*.5,b*.5,k]],[x,h-drop,0],[a,X,Y])
  }
  // Stamped covers on the vertical faces of the support. `z` is
  // measured from the central bus to the front of the finished part.
  function cover(m:Coating,side:number,x:number,y:number,z:number,w:number,b:number,d:number,k:number){
    const n:V=[0,0,side],a=w*.5,c=b*.5,r=Math.min(d*.31,k*.39,.015)
    t.loft(m,near?[[-d,a,c,k],[-r,a,c,k],[0,a-r,c-r,k-.586*r]]:
      [[-d,a,c,k],[0,a,c,k]],[x,y,side*z],[n,X,Y])
  }
  function pin(x:number,y:number,z:number,r:number,side:number){
    t.pipe(edge,[x,y,side*(z-.008)],[x,y,side*(z+.012)],r,6)
  }
  return {g,t,p,h,lod,ice,dry,near,underpass,band,lens,pillar,boom,cover,pin}
}
export type Mast=ReturnType<typeof works>
