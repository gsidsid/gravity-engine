import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Bench, seal, zinc, edge, pair, soot } from '../tenants/workbench'

export const iron = metal.carbon(0x384247)
export const mesh = metal.grate(0x242526)
export const casting = metal.satin(0x575d5b)
export const tin = metal.turned(0x999f9a)
export const brass = metal.satin(0xa18050)
export const parchment = metal.ceramic(0xc9bda7)
export const chalk = metal.grit(0x918977)
export const varnish = metal.enamel(0x824539)
export const sleeve = metal.elastic(0x3a3932)

// A steel angle, with two dissimilar hems visible from beneath the shelf.
// The rear leg always keys into the horizontal fixing surface at "back".
export function ledge(b: Bench, x: number, y: number, back: number, w: number, depth: number) {
  const { box, bolt, wear, fine, lod, dry } = b
  const z = back + depth
  box(iron, x, y-.028, back+depth*.5, w+.014, .056, depth+.006)
  if (!lod) return
  box(casting, x, y-.06, back+.018, w-.027, .119, .044)
  box(zinc, x, y-.024, z, w+.008, .074, .028)
  box(soot, x, y-.032, z+.014, w-.048, .017, .005)
  if (!fine) return
  wear(x, y+.012, z+.014, w-.04, .03, dry ? 11 : 4, w)
  for (const s of pair) {
    bolt(x+s*(w*.5-.081), y-.085, back+.04, .011)
    box(casting, x+s*(w*.5-.052), y+.013, back+depth*.5, .021, .044, depth-.013)
  }
}

// Pressure gauges share a polished bezel and moveable needle, but the
// dial position is related to the service. A regulator sits below the gauge.
export function gauge(b: Bench, x: number, y: number, back: number, k: number) {
  const { t, view, at, fine, lod } = b
  const n = fine ? 20 : lod ? 12 : 8
  const p = at(x,y,back)
  t.pipe(iron, at(x,y,back-.004), at(x,y,back+.073), .128, n)
  t.pipe(parchment, at(x,y,back+.066), at(x,y,back+.078), .112, n)
  if (!lod) return
  t.band(tin, p, .024,.095,.135,.106, fine ? .004 : 0,n,view)
  const v = (angle:number,r:number,z:number) => at(x+Math.sin(angle)*r,y+Math.cos(angle)*r,back+z)
  t.beam(varnish, v(k,-.026,.081), v(k,.088,.081), .012, .009)
  t.pipe(soot, at(x,y,back+.076),at(x,y,back+.094),.014,8)
  if (fine) for (let j=0;j<13;j++) {
    const a = (j-6)*.35
    t.beam(j>9 ? varnish : iron,v(a,j%3 ? .088 : .076,.0782),v(a,.101,.0782),.005,.004)
  }
}

// Flush return handles leave finger room. Cartridge bin widths follow
// their contents, all measured from the same rail.
export function pull(b: Bench, x: number, y: number, z: number, w: number, grip: Coating) {
  const { box, bolt, lod, fine } = b
  box(seal,x,y,z+.006,w+.082,.085,.023)
  if (!lod) return
  for (const s of pair) {
    const q = x+s*w*.5
    box(zinc,q,y,z+.028,.027,.065,.061)
    bolt(q,y-.018,z+.0585,.007)
  }
  box(grip,x,y+.014,z+.058,w+.045,.022,.026)
  if (fine) box(edge,x,y+.023,z+.071,w+.025,.005,.004)
}

export function drawer(b: Bench, x: number, y: number, z: number, w: number, h: number, finish: Coating) {
  const { box, fine, lod, wear } = b
  box(seal,x,y,z+.025,w,h,.058)
  box(finish,x,y,z+.051,w-.021,h-.024,.044)
  if (!lod) return
  pull(b,x,y+h*.163,z+.073,Math.min(w*.385,.38),casting)
  if (!fine) return
  const x0 = x-w*.5+.086
  box(iron,x0,y-h*.205,z+.074,.113,.049,.01)
  box(chalk,x0,y-h*.205,z+.079,.088,.028,.005)
  wear(x,y+h*.5-.012,z+.073,w-.048,.038,4,w+y)
}
