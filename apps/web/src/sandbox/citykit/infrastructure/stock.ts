/** Common foundry tooling. All coordinates are metres. Pins, unions and castings
 * have actual returns so an installation also reads from below or behind. */
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal, formedTube, milled } from '../../port/metalwork.ts'
import { type V, type Coating, type Axes, X, Y, Z, add, sub, mul, unit, cross } from '../../vessel/geometry.ts'
import { palette } from '../asset.ts'

export const signs = [-1, 1]
export const down: V = [0, -1, 0]
export const upright: Axes = [Y, Z, X], front: Axes = [Z, X, Y], across: Axes = [X, Y, Z]
export const gasket = metal.elastic(0x1c2225), rubber = metal.cord(0x313536)
export const steel = metal.turned(0xaab0ab), galvanic = metal.satin(0x706f68)
export const porcelain = metal.ceramic(0xc8c5ae), bronze = metal.satin(0xab703b)
export const caution = metal.amber(0xe58f36), oil = metal.carbon(0x28323a)
export const socket = (name: string, at: V, normal: V) => ({ name, at, normal })

// Shared city signal phosphors, paired with the fleet's own less saturated
// shop stocks. Uncoated steel and replacement panels keep separate finishes.
const factory = {
  alpine: { ...palette('alpine'),
    frame:metal.carbon(0x343f41), panel:metal.enamel(0x617671), trim:metal.satin(0x929788),
    inlay:metal.enamel(0x41525a), tread:metal.grit(0x54564e), accent:metal.enamel(0xc36337),
    glass:metal.glass(0x233c42), seam:metal.elastic(0x182324),
  },
  ice: { ...palette('ice'),
    frame:metal.satin(0x3e4b51), panel:metal.ceramic(0xb3bfbe), trim:metal.turned(0x8a9698),
    inlay:metal.enamel(0x415e68), tread:metal.elastic(0x373f42), accent:metal.enamel(0xc17a38),
    glass:metal.glass(0x1c3542), seam:metal.elastic(0x1e2730),
  },
  badlands: { ...palette('badlands'),
    frame:metal.carbon(0x423e3b), panel:metal.ceramic(0x99654c), trim:metal.satin(0xa38368),
    inlay:metal.enamel(0x45495a), tread:metal.grit(0x605850), accent:metal.enamel(0xcf9f46),
    glass:metal.glass(0x303840), seam:metal.elastic(0x211e1a),
  },
}

export function foundry(w: Works, theme: PortTheme, fine: boolean) {
  return {
    w, g: w.g, m: factory[theme], fine,
    frost: theme === 'ice', dust: theme === 'badlands',
    facets: fine ? 16 : 8, cut: fine ? .021 : 0,
  }
}
export type Stock = ReturnType<typeof foundry>
export type Draw = (w: Works, theme: PortTheme, fine: boolean) => void

/** Flanged column shoe. Ice loads feed into a thermal break, arid sites have a
 * wide bell dust skirt, and alpine shoes expose a pair of stainless gussets. */
export function shoe({g, m, frost, dust, fine}: Stock, x: number, z: number, a: number, b: number, h: number, y = 0) {
  const c = .17 * Math.min(a, b)
  g.loft(frost ? m.inlay : gasket, [[y, b/2, a/2, c], [y+h*.34, b*.49, a*.49, c]], [x,0,z], upright)
  g.loft(dust ? m.trim : m.frame, [
    [y+h*.27, b*.48, a*.48, c],
    [y+h*.52, b*.47, a*.47, c],
    [y+h, b*(dust ? .28 : .36), a*(dust ? .31 : .36), c*.75],
  ], [x,0,z], upright)
  if (frost) g.box(m.panel, [x,y+h*.67,z], [a*.91,h*.225,b*.91], .12*h)
  if (!frost && !dust) for (const s of signs)
    g.beam(m.trim, [x+s*.409*a,y+h*.49,z], [x+s*.299*a,y+h*.99,z], .13*h, b*.39)
  if (fine) for (const s of signs) for (const t of signs) {
    const r = .055 * Math.min(a,b)
    g.pipe(steel, [x+s*a*.34,y+h*.53,z+t*b*.34], [x+s*a*.34,y+h*.831,z+t*b*.34], r, 6)
  }
}

/** An insulated collar, open-backed to sit on the underlying pipe. */
export function union({g,m,fine,frost,dust,facets}: Stock, p: V, r: number, axes: Axes, stock: Coating = m.trim) {
  const w = (frost ? 1.27 : dust ? .88 : .72)*r
  if (!fine) {
    // Close the flange against the mating surface, omitting its hidden bore.
    const ring = frost ? m.panel : dust ? m.inlay : stock
    const lip = frost ? 1.34 : dust ? 1.41 : 1.33
    g.turn(ring,p,[[-w,.925*r],[-w*.91,lip*r],[w*.88,1.236*r],[w,.928*r]],8,axes)
    return
  }
  g.band(stock,p,-w,w,r*1.22,.91*r,0,facets,axes)
  if (frost) g.band(m.panel,p,-w*.67,w*.67,r*1.34,1.15*r,0,facets,axes)
  if (dust) g.turn(m.inlay,p,[[-w*.93,1.16*r],[-w*.74,1.41*r],[w*.8,1.24*r],[w*.81,1.16*r]],facets,axes)
  if (!frost && !dust) g.band(m.accent,p,-.18*r,.18*r,1.33*r,1.19*r,0,8,axes)
  if (fine) for (const s of signs)
    g.band(gasket,p,w*s-.068*r,w*s+.068*r,1.245*r,.958*r,0,facets,axes)
}

/** Turned clamping band on a continuous host cylinder. Both radial lands
 * must terminate within that host along their entire circumference. Only
 * then is the bore fully buried and safe to skip. Keep the exposed crown
 * width, radius and angular registration on both drawing tiers.
 * Exposed bores, unions and uncoupled sockets use g.band instead. */
export function clampRing({g,fine}:Stock,stock:Coating,p:V,lo:number,hi:number,r:number,inside:number,
  bevel:number,steps:number,b:Axes) {
  const c=Math.min(bevel,(hi-lo)*.45,(r-inside)*.4)
  g.turn(stock,p,fine
    ? [[lo,inside],[lo,r-c],[lo+c,r],[hi-c,r],[hi,r-c],[hi,inside]]
    : [[lo,inside],[lo+c,r],[hi-c,r],[hi,inside]],steps,b)
}

/** Formed centreline with both ends inserted in their sockets. */
export function line({g,fine}: Stock, material: Coating, path: V[], radius: number, bend: number) {
  formedTube(g,material,path,radius,bend,fine ? 10 : 6)
}

/** Catenary approximation between two level anchors. A single swept tube
 * preserves tangency. The outboard ends are buried in the tensioners. */
export function sag({g,fine}: Stock, stock: Coating, from: V, to: V, drop: number, r: number) {
  const dz = sub(to,from)
  const segments = fine ? 16 : 8, n = fine ? 8 : 5
  const side = unit(cross(dz,Y))
  for (let i = 0; i <= segments; i++) {
    const u = i / segments
    const p = add(add(from,mul(dz,u)), [0,-4*drop*u*(1-u),0])
    const t = unit(add(dz,[0,4*drop*(2*u-1),0]))
    const up = cross(t,side)
    const base = g.pos.length / 3
    for (let j = 0; j < n; j++) {
      const a = 2*Math.PI*j/n
      const normal = add(mul(side,Math.cos(a)),mul(up,Math.sin(a)))
      g.vertex(add(p,mul(normal,r)),normal,stock)
      if (i) {
        const b = base+j, c = base+(j+1)%n
        g.idx.push(b-n,b,c,b-n,c,c-n)
      }
    }
  }
}

/** Operator drawer. A folded lip drains rain, a dielectric cap keeps out ice,
 * and the desert version puts a second skin over its inlet. Flush to +Z. */
export function hatch(a: Stock, p: V, w: number, h: number) {
  const {g,m,fine,frost,dust} = a, [x,y,z] = p
  const u = Math.min(w,h)
  if (fine) milled(g,m.seam,p,w,h,.17*u,.079*u,.014*u,2)
  else g.box(m.seam,p,[w,h,.17*u])
  g.box(m.panel,[x,y,z+.092*u],[.908*w,.904*h,.052*u],fine?.018*u:0)
  if (dust) {
    for (const s of signs) g.box(m.trim,[x+s*.227*w,y,z+.144*u],[.047*w,.71*h,.094*u])
    for (let i = -2; i <= 2; i++) g.beam(m.inlay,[x-.378*w,y+.13*h*i,z+.189*u],[x+.378*w,y+.13*h*i,z+.189*u],.082*h,.082*u)
  } else if (frost) {
    g.box(m.inlay,[x,y,z+.141*u],[.701*w,.681*h,.057*u],fine?.019*u:0)
    g.box(m.signal,[x,y-.172*h,z+.174*u],[.518*w,.047*h,.027*u])
  } else {
    g.box(m.trim,[x,y+.432*h,z+.104*u],[.965*w,.077*h,.217*u])
    g.box(m.glass,[x,y+.088*h,z+.128*u],[.654*w,.248*h,.049*u])
    g.box(m.signal,[x-.121*w,y+.088*h,z+.155*u],[.308*w,.043*h,.022*u])
  }
  if (fine) {
    g.box(steel,[x+.383*w,y-.219*h,z+.142*u],[.042*w,.273*h,.084*u],.008*u)
    for (const s of signs) g.pipe(galvanic,[x-.408*w,y+s*.328*h,z+.11*u],[x-.408*w,y+s*.328*h,z+.148*u],.028*u,6)
  }
}

/** Signal lens with a conventional captive bezel and keyed socket. */
export function lens({g,m,facets}: Stock, p: V, r: number, axes: Axes = front, material: Coating = m.glow) {
  g.band(gasket,p,-.35*r,.36*r,r,0,0,facets,axes)
  g.turn(material,p,[[.29*r,.816*r],[.58*r,.783*r],[.74*r,.48*r],[.79*r,0]],facets,axes)
}

