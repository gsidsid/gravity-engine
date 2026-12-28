import { type Yard, ink } from '../../../urban/admiralty/works'
import { returnWall } from '../reveal'
import { metal } from '../../../port/metalwork'
import { type Axes, X, Y, Z } from '../../../vessel/geometry'
import { cast, jamb, screw, slab } from '../../fabric/armour'
import { digit, hands, lettering, pearl } from './airType'

export const fore:Axes=[Z,X,Y]
export const boot=metal.elastic(0x171d1f),seal=metal.carbon(0x28353a)
export const alloy=metal.turned(0x969b96),pipe=metal.satin(0x7b8080)
export const ivory=metal.ceramic(0xd6d6c7),hot=metal.amber(0xe79842)
export const window=metal.glass(0x15313c)
const port=metal.optic(0xc83c23),starboard=metal.optic(0x389969)

// Use aviation enamel, spun alloy and ceramic shields for parts that
// would otherwise inherit masonry and decking coatings from the port.
export function airframe(d:Yard):Yard{
  const hull=d.dry?metal.enamel(0xa64e30):d.ice?metal.ceramic(0xbac4c5):metal.ceramic(0x909b93)
  const service=d.dry?metal.carbon(0x4b4038):d.ice?metal.enamel(0x364857):metal.enamel(0x2a4744)
  const spine=d.dry?metal.satin(0x7c5846):d.ice?metal.satin(0x53616c):metal.enamel(0x385d59)
  const feature=d.dry?metal.amber(0xdd9b43):d.ice?metal.enamel(0xc76935):metal.amber(0xbf8739)
  return {...d,hull,spine,service,feature,alum:d.dry?alloy:ivory,lip:pipe}
}

// Read the two-letter prefix and stand number from the real pad.
// A returned edge and flush rivets surround the illuminated plaque.
export function register(d:Yard,id:string,x:number,y:number,z:number,h:number){
  const w=3.813*h
  slab(d,[x,y,w,1.374*h,h*.137],z-.176,z+.169,boot,.056,alloy)
  lettering(d,id.slice(0,-1),x-h*.498,y,z+.169,1.882*h,h,pearl)
  digit(d,Number(id.slice(-1)),x+h*.872,y,z+.169,h,pearl)
  for(const k of hands){
    d.box(d.feature,x+k*h*1.544,y,z+.153,.091*h,.796*h,.121)
    if(d.fine)for(const s of hands)screw(d,x+k*h*1.323,y+s*h*.529,z+.169,.052*h)
  }
}

// The reveal is measured from the actual breather seal. An exposed
// abrasion strip protects the lower corner where a wiper parks.
export function pane(d:Yard,x:number,y:number,z:number,w:number,h:number,cut:number){
  slab(d,[x,y,w,h,cut],z-.17,z+.175,ink,.034)
  slab(d,[x,y,w-.31,h-.282,cut*.819],z+.136,z+.259,window,.045)
  if(!d.mid)return
  jamb(d,[x,y,w-.062,h-.07,cut*.937],z+.103,.216,.104,d.lip)
  if(d.fine)d.box(alloy,x,y-h*.397,z+.263,w*.693,.043,.052)
}

export function navigation(d:Yard,x:number,y:number,z:number,s:1|-1){
  const m=s>0?port:starboard
  const r=returnWall(d,x,z,s)
  slab(r,[0,y,1.921,.913,.194],-.309,.098,boot,.078,alloy)
  slab(r,[0,y+.012,1.651,.669,.139],.023,.153,cast,.046)
  slab(r,[0,y+.071,1.313,.237,.066],.117,.232,m,.047)
  // Wingtip optics must also read from an oblique approach.
  for(const k of hands){
    r.box(m,k*.897,y+.06,.013,.124,.283,.248,.038)
    if(!d.mid)continue
    r.box(pipe,k*.716,y-.068,.161,.069,.352,.137,.01)
    if(d.fine)screw(r,k*.763,y+.214,.142,.038)
  }
  if(!d.mid)return
  r.box(seal,0,y+.316,.18,1.493,.091,.342,.022)
  r.box(ink,0,y-.174,.164,1.216,.107,.078)
  if(d.fine)for(const k of [-2,-1,0,1,2])r.box(pipe,k*.205,y-.164,.206,.136,.053,.044)
}
