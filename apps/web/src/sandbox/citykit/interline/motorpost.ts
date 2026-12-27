import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import type { Works } from '../../port/kit'
import { type Yard, ink, rib, zinc, yard } from '../../urban/admiralty/works'
import { pad, weld } from '../fabric/armour'
import { cartridge } from '../roadlights/heads'
import { gantry } from './motorpostRoute'
import { hands, ochre, steel } from './section'

// Plumb median socket, with room for a 2.5% pitch either way underneath.
// The open breezeway at Range, heated pressure casing at Frost, and
// grit screens at Copper each deliver four independently aimed optics.
function upright(d:Yard){
  const {t,box,mid,fine,ice,dry}=d
  pad(d,0,0,3.121,1.249,1.067,2.217,.199,d.service,.088)
  pad(d,0,0,2.571,1.088,2.075,4.067,.158,d.hull,.069)
  if(ice){
    pad(d,0,0,1.813,.92,3.834,21.673,.176,d.hull,.085)
    for(const s of hands){
      box(d.lip,s*.83,11.134,0,.334,14.566,.694,mid?.069:0)
      if(mid)box(d.service,s*.992,10.618,0,.188,12.561,.274)
    }
    for(let i=0;i<4;i++)box(i?steel:d.feature,0,4.97+3.611*i,0,2.131,.337,1.066)
  }else{
    for(const s of hands){
      const x=(dry?.789:.614)*s
      box(dry?d.hull:steel,x,12.69,0,.542,17.813,.773,mid?.088:0)
      if(mid)box(rib,x+s*.23,11.014,0,.221,13.672,.427)
    }
    const n=dry?6:3
    for(let i=0;i<n;i++){
      const y=5.43+i*11.89/(n-1)
      box(i===0?d.feature:d.service,0,y,0,dry?2.414:1.874,dry?.972:.496,.964)
      if(mid&&dry)for(const s of hands)box(weld,s*.716,y+.117,0,.293,.386,1.103)
    }
    if(dry)box(ink,0,11.167,0,.586,15.478,.377)
    else if(mid)for(let i=0;i<7;i++){
      const q=i%2===0?1:-1,y=5.016+i*1.423
      t.beam(d.lip,[-.61*q,y,0],[.61*q,y+1.22,0],.169,.367)
    }
  }
  box(d.service,0,20.717,0,2.236,1.416,1.163,.132)
  if(!mid)return
  for(const s of hands){
    box(rib,s*1.262,3.194,0,.259,1.283,.808,.069)
    box(ochre,s*1.404,3.223,0,.063,.312,.693)
    if(fine)for(const y of [2.74,3.646])
      t.pipe(zinc,[1.339*s,y,0],[1.45*s,y,0],.081,6)
  }
}

function outreach(d:Yard,s:-1|1){
  const {t,box,mid,fine,ice,dry}=d
  const v=s*5.955
  box(d.service,0,17.743,v,1.482,1.263,11.892,mid?.141:0)
  box(d.feature,0,17.684,s*11.737,1.619,1.473,.64,.092)
  if(ice) {
    t.beam(d.lip,[0,14.842,s*.343],[0,17.691,s*3.192],.726,1.14)
    box(d.hull,0,18.419,s*6.052,1.947,.864,11.652,.115)
    if(mid)for(const k of hands)box(steel,k*.929,18.522,s*6.061,.238,.327,11.26)
  }else if(dry){
    box(d.lip,0,20.287,s*4.229,1.012,.532,8.22)
    t.beam(rib,[0,20.287,s*8.178],[0,17.858,s*10.607],.531,.819)
    if(mid)for(let i=0;i<3;i++)box(d.hull,0,19.249,(2.311+i*2.624)*s,.77,2.319,.349)
  }else{
    // Tension stays are the two thin structural members of this arm.
    for(const k of hands){
      t.pipe(steel,[.612*k,21.31,s*.413],[.612*k,18.118,s*10.663],.088,mid?9:6)
      if(mid)t.pipe(ink,[.614*k,20.947,s*1.603],[.614*k,20.651,s*2.554],.147,fine?12:7)
    }
  }
  for(const lane of [4.5,9.9]){
    const z=lane*s
    box(d.lip,0,17.143,z,1.877,.552,1.472,.094)
    if(!mid)continue
    for(const k of hands) {
      box(weld,k*.747,17.695,z,.161,.827,.888)
      if(fine)t.pipe(zinc,[k*.804,17.697,z],[k*.873,17.697,z],.106,6)
    }
  }
}

/** Use an individual Interurban A1 street lantern mast/N or route/N
 * prototype. The stock daylight switch finds the four downward quads
 * and preserves the lane controls as separate, always-readable facets. */
export function motorpost(g:Works,theme:PortTheme,lod:number,route:boolean){
  const d=yard(g,theme,lod)
  const lens=metal.optic(d.ice?0xffdbac:d.dry?0xffe2b6:0xdaf4ed)
  // Keep these four lenses independent of all directional signs. There
  // are no other downward-facing optical triangles on the prototype.
  for(const s of hands)for(const lane of [4.5,9.9])
    cartridge(g,lod,0,route?9.847:16.284,s*lane,route?3.12:3.537,2.158,.704,lens,d.service)
  if(route)gantry(d)
  else {
    upright(d)
    for(const s of hands)outreach(d,s)
  }
}
