import type { Coating } from '../../vessel/geometry'
import { type Shop, casing, tray, iron, charcoal, cast, zinc, seal, steel } from './shop'

// Flush service cover. The black rebate, chipped seat and door stop occupy
// different depth planes. Keep the corner of the access plate aligned with
// the turn of the conduit so a hinge can travel without crossing the bus.
export function hatch(a: Shop, x: number, z: number, y: number, l: number, d: number,
    m: Coating, rise = .108) {
  const cut = Math.min(l,d)*.145
  const q = Math.min(cut*.374, rise*.428)
  casing(a,x,z,[[y,l,d,cut,iron],[y+rise*.527,l,d,cut,zinc],
    [y+rise*.82,l-q,d-q,cut-.29*q,m]],seal)
  if(!a.near)return
  casing(a,x,z,[[y+rise*.812,l-2*q,d-2*q,cut-.586*q,cast],
    [y+rise,l-2*q,d-2*q,cut-.586*q,m]],m)
  const cx=x-l*.247
  a.block(charcoal,cx,y+rise,z,l*.151,rise*.119,d*.326)
  a.block(steel,cx,y+rise*1.129,z,l*.052,rise*.147,d*.245,.007)
  for(const k of [-1,1])a.block(iron,x+l*.39,y+rise*.969,z+k*d*.253,l*.127,rise*.432,d*.094)
}

// Cable ladder on short clipped feet, with real terminal shoes. The trunk
// enters each enclosure under a stainless compression plate at its mitre.
export function channel(a:Shop,m:Coating,x:number,y:number,z:number,edge:number,
    jog:number,sign:number,count:number) {
  const route:[number,number][]=jog ? [
    [x-edge,sign*(z-2*jog)],[x-edge+2*jog,sign*z],
    [x+edge-jog,sign*z],[x+edge,sign*(z-jog)],
  ] : [[x-edge,sign*z],[x+edge,sign*z]]
  tray(a,iron,y+.029,route,.149,.083)
  tray(a,m,y+.112,route,.085,.032)
  const n = Math.max(2, count)
  for (let i=0;i<n;i++) {
    const u=x-edge+2*jog+(i+.5)*(2*edge-3*jog)/n
    a.block(cast,u,y+.042,sign*z,.129,.084,.192)
    a.block(zinc,u,y+.128,sign*z,.068,.056,.179)
  }
  for(const [cx,cz] of [route[0],route[route.length-1]]) {
    a.block(charcoal,cx,y+.091,cz,.318,.182,.362,.033)
    a.block(m,cx,y+.176,cz,.274,.052,.307,.012)
    a.block(iron,cx-.046,y+.202,cz,.037,.012,.183)
  }
}
