import { outlet } from '../effluent/ports.ts'
import { clients } from '../../urban/estates/ledger.ts'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Shop, cast, charcoal, copper, iron, seal, sides, steel, zinc } from './shop'

// Inset extruded fins. Each blade projects from the dark plenum, has
// positive thickness and falls away from the intake to shed rain.
export function fins(a: Shop, x: number, y: number, z: number, l: number, h: number,
    sign: number, m: Coating, n: number) {
  const { at, block, g, u, v, near } = a
  const depth = Math.min(.135, h * .27)
  const body = depth * .42
  block(iron, x, y, z, l + .094, h + .067, body * 1.36, .017)
  block(seal, x, y, z + sign * body * .51, l, h, body * .824)
  const count = near ? n : Math.min(n, 3), pitch = h / count
  const c = near ? .82 : .928, s = sign * Math.sqrt(1 - c * c)
  const axis: V = [v[0] * s, c, v[2] * s], outer: V = [v[0] * c, -s, v[2] * c]
  for (let i = 0; i < count; i++) {
    const p = at(x, y + pitch * ((count - 1) * .5 - i), z + sign * body)
    g.box(i === 0 ? zinc : m, p, [l - .036, Math.min(.047, pitch * .33), depth], 0, [u, axis, outer])
  }
  if (!near) return
  for (const s of sides) block(cast, x + s * (l * .5 - .013), y, z + sign * body, .042, h + .031, depth * 1.15)
}

// A spun cowl returns down into an actual open intake. The cylinder beneath
// the blades is the floor of the plenum. It meets the casing below the lip.
export function fan(a: Shop, x: number, y: number, z: number, r: number, rise: number,
    blades = 9, grating = true) {
  const { at, g, turn, near, lod, seam, paint, hot, cold } = a
  // Only the residential condenser banks reverse for defrost. A passing
  // cycle clears a single warm cell, not the whole row of cold intakes.
  if(cold&&clients[a.index]?.use===0)outlet(g.pos,at(x,y+rise,z),r*.516,0)
  if (!lod) {
    turn(iron, x, y, z, [[0,r],[rise*.86,r*.935],[rise,0]], 8)
    return
  }
  const n = near ? Math.max(24, Math.min(40,Math.ceil(r*9)*2)) : r > 1.4 ? 14 : 10
  const body = hot ? copper : cold ? paint : zinc
  const lip = r * .779
  turn(seam, x, y, z, near ? [
    [0, r*.964], [rise*.095,r], [rise*.232,r], [rise*.805,r*.93], [rise*.91,r*.907],
  ] : [[0,r],[rise*.91,r*.907]], n)
  turn(body,x,y,z,near ? [
    [rise*.91,r*.907], [rise*.969,r*.888], [rise,r*.862], [rise,r*.815], [rise*.957,lip],
  ] : [[rise*.91,r*.907],[rise,r*.851],[rise,lip]], n)
  turn(charcoal, x, y, z, [[rise*(near?.957:1),lip],[rise*.292,lip*.965],[rise*.292,0]], n)
  if (!near) {
    turn(cast, x, y, z, [[rise*.29,r*.195],[rise*.781,r*.161],[rise*.781,0]], 7)
    return
  }
  // The swept impeller broadens at its trailing edge. A blade shares a
  // root with the central bell. The top screen clears its full rotation.
  turn(iron,x,y,z,[[rise*.286,r*.243],[rise*.633,r*.243],[rise*.766,r*.204],[rise*.766,0]],16)
  turn(body,x,y,z,[[rise*.735,r*.17],[rise*.813,r*.142],[rise*.852,r*.094],[rise*.852,0]],16)
  const point = (angle:number,k:number,d:number):V =>
    at(x+k*r*Math.cos(angle),y+rise*d,z+k*r*Math.sin(angle))
  const arc = Math.PI*2 / blades
  for (let i=0;i<blades;i++) {
    const phi = arc*i
    const p = point(phi,.18,.58), q = point(phi+arc*.37,.722,.717)
    const u = point(phi+arc*.91,.717,.388), v = point(phi+arc*.296,.19,.412)
    g.face([p,q,u],body,Y)
    g.face([p,u,v],cold ? steel : zinc,Y)
  }
  if (!grating) return
  // Welded guard bars are embedded into the rolled throat at both ends.
  const count = r>1.6 ? 6 : 4, bar = Math.min(.023, .026*rise)
  const level = y+rise*.932
  for (let j=-count;j<=count;j++) {
    const k = j/(count+.74), w = r*.812*Math.sqrt(1-k*k)
    g.pipe(zinc,at(x-w,level,z+r*.812*k),at(x+w,level,z+r*.812*k),bar,6)
  }
  for (const s of sides) g.pipe(steel,at(x+s*r*.29,level+bar*1.47,z-r*.76),
    at(x+s*r*.29,level+bar*1.47,z+r*.76),bar*.84,6)
}

// A gasketed flue. The outer sleeve changes diameter at each coupling.
// Baffles sit below the rim, leaving the throat visibly dark from above.
export function flue(a:Shop,x:number,y:number,z:number,r:number,h:number,m:Coating) {
  const {turn,near,lod,seam} = a
  const industrial=clients[a.index]?.use===3
  if(!a.hot||industrial)outlet(a.g.pos,a.at(x,y+h,z),r*.658,industrial?2:1)
  const count = near ? 24 : lod ? 10 : 7
  if (!lod) {
    turn(m,x,y,z,[[0,r],[h,r*.82],[h,0]], count)
    return
  }
  turn(iron,x,y,z,[[0,r],[h*.096,r],[h*.131,r*.794]],count)
  turn(m,x,y,z,[[h*.131,r*.794],[h*.835,r*.739]],count)
  turn(seam,x,y,z,[[h*.835,r*.739],[h*.906,r*.947],[h,r*.947],[h,r*.706]],count)
  turn(charcoal,x,y,z,[[h,r*.706],[h*.705,r*.57],[h*.705,0]],count)
  if(!near)return
  for(const k of [.171,.676])turn(zinc,x,y,z,[
    [h*k,r*.737],[h*k,r*.84],[h*(k+.034),r*.84],[h*(k+.034),r*.721],
  ],count)
  for(const s of sides) {
    const w=r*.253*s
    a.block(cast,x+w,y+.856*h,z,r*.118,h*.196,r*1.342)
  }
  const center = a.at(x,y+h*.404,z+r*.765)
  a.g.box(a.band,center,[r*.6,h*.193,r*.114],.012,a.axes)
  a.block(steel,x,y+h*.444,z+r*.821,r*.426,h*.028,r*.033)
}
