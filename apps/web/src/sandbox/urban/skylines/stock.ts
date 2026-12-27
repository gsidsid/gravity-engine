import { occupied } from '../../citykit/stackskin/rooms'
// Flight-height silhouettes, the street entrance and the curtain-wall shop
// all read this one survey. Every dimension passed to these builders is in m.
import type { PortTheme } from '../../berths/reserve'
import { core, windows } from '../../headhouses/section'
import { type Works, tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'

export const sides = [-1,1]
export const shadow = metal.carbon(0x22282c)
export const alloy = metal.satin(0x8c8d87)
export const copper = metal.satin(0xa66c46)
export const seal = metal.elastic(0x151b20)

// Select a facing to suit service conditions. An entire building shares
// a small family of metal and stone finishes and a single commissioning hue.
const commissions = {
  alpine: {
    stone:[0xb9b3a5,0x788a92,0x969e9f,0x859a90,0xd2c6ad,0xc3bbad],
    accent:[0x8d6644,0x244f59,0x3f5369,0x59776d,0x765341,0x306754],
    ink:[0xffe5ae,0x99e9ed,0xafc4ff,0xff9b60,0xffbd81,0x9fffc9],
  },
  badlands:{
    stone:[0xa67b62,0x756358,0x9b8d76,0x935138,0xb99577,0x9b7663],
    accent:[0x583e39,0x733926,0x2e485d,0x764327,0x863d2d,0x403736],
    ink:[0xffaa77,0xff7d4a,0x88dfea,0xffde87,0xffac72,0xff8fa5],
  },
  ice:{
    stone:[0x97a3a5,0x616b78,0xb2b5ad,0x818f99,0xbac4d1,0xc0baac],
    accent:[0x37566e,0x9a5032,0x3f4e63,0x965834,0x445678,0x564b4a],
    ink:[0xfaca8e,0xff8f5a,0x90cff7,0xffb470,0x95d0ff,0xffce86],
  }
}

export function survey(g:Works,theme:PortTheme,role:number,u:number,v:number,h:number,detail:boolean,lod=1){
  const {stone,accent,ink}=commissions[theme]
  const basalt=metal.grit(stone[role])
  const paint=metal.enamel(accent[role])
  const dry=theme==='badlands', cold=theme==='ice'
  const base=[20,25,29,17,34,16][role]+(cold?3:0)
  return {g,theme,role,u,v,h,detail,lod,dry,cold,base,basalt,paint,ink:ink[role],...stock[theme]}
}
export type Site=ReturnType<typeof survey>

// Vertical surfaces carry the room shader. Sloping returns have a different
// material and never masquerade as rooms. Jambs project past the sill.
export function rooms(b:Site,x:number,z:number,w:number,d:number,y:number,top:number,id:number,skin:Coating){
  const {g,detail,cold,dry}=b
  const house=b.role===5
  const corner=Math.min(w*.245,d*.23,house?(cold?4.72:dry?2.7:3.89):1.73)
  const foot=house?.41:0,edge=house?.31:0
  const sill=Math.min(2.45,(top-y)*.14),cap=Math.min(1.41,(top-y)*.1)
  if(!detail){
    const room = house ? g : occupied(g,b.theme,b.lod,b.role,b.role===0?'hotel':'office')
    core(room,x,z,[
      [y,w-foot,d-foot,corner,shadow],
      [y+sill,w,d,corner,skin],
      [top-cap,w,d,corner,windows(id,id===tile.windows?tile.glazing:id,id,skin)],
      [top,w+edge,d+edge,corner,skin],
    ])
    return
  }
  // Align secondary steel to actual room pitches. The front and back of
  // a wing have the same storeys, but only the sun face needs deep fins.
  const lo=y+sill,hi=top-cap
  const span=2*(w-corner)
  const count=Math.max(1,Math.round(span/(id===tile.offices?1.7:2.4)))
  const stories=Math.max(1,Math.round((hi-lo)/(id===tile.offices?3.5:3.6)))
  for(const k of sides){
    const back=k<0
    const face=z+k*d
    const projection=back?.26:cold?.52:dry?1.34:.78
    const trim=(a:number,y:number)=>[x+a,y,face+k*projection*.42] as V
    for(let i=0;i<=count;i+=(back?5:3)){
      const j=span*(i/count-.5)
      g.g.beam(i%2?skin:b.frame,trim(j,lo-.08),trim(j,hi+.08),projection,.26)
    }
    for(let i=0;i<=stories;i+=(back?6:4)){
      const level=lo+(hi-lo)*i/stories
      g.g.beam(b.frame,trim(-span*.5,level),trim(span*.5,level),.37,projection*1.47)
    }
  }
  if(top-y>26) for(const k of sides) {
    const px=x+k*w
    const n=Math.max(1,Math.round((d-corner)/3.1))
    for(let i=0;i<=n;i++){
      const zz=z+(d-corner)*(i/n*2-1)
      g.g.beam(skin,[px,lo-.12,zz],[px,hi+.12,zz],.28,.85)
    }
  }
}

// A reveal can span an entire mechanical floor. Every chord is a single
// extrusion let into its neighbouring sockets, with the same cross-section
// right through a raked transfer.
export function beam(b:Site,m:Coating,a:V,c:V,h:number,w=h){
  if(!b.detail)b.g.g.beam(m,a,c,h,w)
}

// A roof ledge is integral to the occupied wing. Drainage, flashing, window
// access and the lights are located with respect to its actual outer face.
export function canopy(b:Site,x:number,z:number,w:number,d:number,y:number,depth:number,m:Coating){
  const {g}=b
  const cut=Math.min(w*.24,d*.21,b.role===5?(b.cold?4.32:2.91):1.83)
  const inset=b.role===5?Math.min(1.83,depth*.48):0
  if(!b.detail){
    core(g,x,z,[
      [y-depth,w-inset,d-inset,cut,shadow],
      [y-depth*.52,w,d,cut,m],
      [y,w,d,cut,b.frame],
    ])
    return
  }
  const span=w-cut
  for(const k of sides){
    const face=z+d*k
    g.g.beam(alloy,[x-span,y-.16,face],[x+span,y-.16,face],.22,.26)
    const count=Math.ceil(span*2/5.17)
    for(let i=0;i<count;i++){
      const a=x-span+2*span*(i+.5)/count
      g.g.box(m,[a,y-depth*.31,face],[.24,depth*.31,.71])
    }
  }
}

// Lamps in this kit have emitting surfaces even on distant instanced
// prototypes. The local point source is only for the main port light rig.
export function lumen(b:Site,x:number,y:number,z:number,w:number,h:number,sign=1,ink=b.ink){
  if(b.detail)return
  const u=sign*w*.5,v=h*.5
  b.g.sheet(tile.ice,ink,[[x-u,y+v,z],[x+u,y+v,z],[x+u,y-v,z],[x-u,y-v,z]],[0,0,sign])
  b.g.lamp([x,y,z],ink,Math.min(4.2,Math.max(1.8,w*.23)),-1)
}

// Use the same sheltered penthouse construction on each climate's exposed
// roof. Retained snow, deep louvers and sun baffles need different setbacks.
export function plant(b:Site,x:number,z:number,w:number,d:number,y:number,top:number){
  const {g,cold,dry}=b
  const house=b.role===5
  const c=house?Math.min(w,d)*.24:Math.min(Math.min(w,d)*.19,1.41)
  const r=house?(cold?.94:dry?.68:.81):1
  const edge=house?.36:0
  const a=(top-y)*.28
  if(!b.detail){
    core(g,x,z,[
      [y,w,d,c,b.frame],
      [top-a,w*r,d*r,c,b.basalt],
      [top-.42,w*r,d*r,c,windows(tile.vent,tile.vent,tile.vent,b.paint)],
      [top,w*r+edge,d*r+edge,c,b.shell],
    ])
    for(const sign of sides)g.lamp([x+sign*(w*r-c),top,z+d*r],0xff4527,3.66,1)
    return
  }
  const n=Math.ceil((w*r-c)*2/4.1)
  const span=w*r-c
  for(const sign of sides){
    const zz=z+d*r*sign
    for(let i=0;i<=n;i++){
      const px=x+span*(i/n*2-1)
      g.g.beam(b.frame,[px,top-a,zz],[px,top-.39,zz],.52,.31)
    }
    for(let i=1;i<6;i++){
      const level=top-a+(a-.46)*i/6
      g.g.beam(alloy,[x-span,level,zz],[x+span,level,zz],.17,.67)
    }
  }
}
