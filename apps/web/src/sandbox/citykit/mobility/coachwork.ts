import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { formedTube, metal, milled } from '../../port/metalwork'
import { X, Y, Z, type Axes, type Coating, type V } from '../../vessel/geometry'
import { palette } from '../asset.ts'

export const up: Axes = [Y, Z, X], nose: Axes = [Z, X, Y]
export const pair = [-1, 1] as const
export const rubber = metal.elastic(0x1b2024), alloy = metal.satin(0x92948d)
export const chalk = metal.ceramic(0xe0d9bb), tail = metal.optic(0xfd5039)
export const cork = metal.grit(0x784637), wire = metal.cord(0x293539)

export function yard(w: Works, theme: PortTheme, fine: boolean) {
  const g = w.g, m = palette(theme)
  const ice = theme === 'ice', dust = theme === 'badlands'
  const n = fine ? 16 : 8
  const tube = (stock: Coating, points: V[], radius: number, bend: number) =>
    formedTube(g, stock, points, radius, bend, fine ? 8 : 6)
  // A returned lip catches light at an oblique view. The distant stamping
  // keeps the rolled corners at a lower segment count.
  const casework = (stock: Coating, at: V, width: number, height: number, depth: number, r: number) => {
    if (fine) milled(g, stock, at, width, height, depth, r, Math.min(depth * .21, r * .38), 2)
    else g.box(stock, at, [width, height, depth], Math.min(.024, r))
  }
  return { w, g, m, fine, n, ice, dust, tube, casework }
}
export type Yard = ReturnType<typeof yard>

/** Split rim, compliant outer bead and a separate hub. The axle is local X.
 * Radial profile reaches exactly r above and below the spindle in both LODs. */
export function wheel({g,m,n,ice,dust,fine}: Yard, at: V, r: number, half: number, hub = .32) {
  const segments = fine ? (r>=.3 ? 32 : 24) : (r>=.3 ? 12 : n)
  const [x,y,z] = at, k = dust ? .69 : ice ? .815 : .77
  const tire = ice ? m.tread : rubber
  g.turn(tire, at, [
    [-half, k*r], [-half, .89*r], [-half*.66, r],
    [half*.66, r], [half, .89*r], [half, k*r], [-half, k*r],
  ],segments)
  g.band(m.trim, at, -half*.89, half*.89, (k+.012)*r, (k-.091)*r, 0, segments)
  g.band(m.frame, at, -half*1.21, half*1.21, hub*r, 0, fine ? .007 : 0, segments)
  for (const s of pair)
    g.pipe(m.accent, [x+s*half*1.18,y,z], [x+s*half*1.34,y,z], hub*r*.71, n, hub*r*.56)
  // Hollow directional spokes keep the silhouette readable when it is parked.
  for (let j=0; j<(fine?6:3); j++) {
    const a = j*Math.PI/(fine?3:1.5)
    const ray = (angle: number, length: number): V =>
      [x, y+r*length*Math.cos(angle), z+r*length*Math.sin(angle)]
    g.beam(fine ? alloy : m.trim, ray(a, hub*.77), ray(a+.24,k-.046), r*.092, half*.97)
  }
  if (fine && ice) for (const s of pair) {
    // Flush serrated keeper discs clamp the winter bead on both sides.
    g.band(alloy, at, s*half-.003, s*half+.003, .882*r, .803*r, 0, 12)
  }
}

/** Folded elastomer saddle. Front and rear sections use the same mounting pin. */
export function saddle({g,m,fine,dust}: Yard, [x,y,z]: V, width: number) {
  g.loft(m.frame, [
    [-.137,width*.395,.017,.01], [-.065,width*.46,.022,.011],
    [.142,width*.186,.016,.008,0,.013],
  ], [x,y,z], nose)
  g.loft(dust ? chalk : m.inlay, [
    [-.144,width*.41,.024,.017], [-.071,width*.5,.038,.02],
    [.074,width*.241,.022,.012], [.151,width*.191,.019,.011,0,.013],
  ], [x,y+.037,z], nose)
  if(fine) g.box(m.accent,[x,y+.023,z-.144],[width*.47,.015,.009],.003)
}

/** Black bezel, recessed route readout, then lit glyphs on the outer glass. */
export function reader(a: Yard, [x,y,z]: V, w: number, h: number) {
  const {g,m,fine,casework}=a
  casework(m.seam,[x,y,z],w,h,.049,.032)
  g.box(m.glass,[x,y,z+.022],[w-.037,h-.041,.009],.003)
  g.box(m.signal,[x-.18*w,y+.19*h,z+.027],[.36*w,.046*h,.003])
  g.box(m.glow,[x+.22*w,y+.19*h,z+.027],[.18*w,.046*h,.003])
  if(fine) {
    for (let j=0;j<3;j++)
      g.box(j===1 ? m.signal : alloy,[x-.08*w,y+h*(.025-.097*j),z+.027],[w*(.54-.087*j),.022*h,.002])
    g.pipe(m.signal,[x+w*.284,y-h*.224,z+.026],[x+w*.284,y-h*.224,z+.031],.011,8)
  }
}
