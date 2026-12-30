import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { type Coating, type V, Y, Z, X } from '../../../vessel/geometry'
import { legend, slab, weld } from '../../fabric/armour'

export const basalt = metal.grit(0x555a57)
export const oxide = metal.enamel(0x7b4736)
export const trace = metal.enamel(0x436677)
export const nickel = metal.satin(0x8a9697)
export const brass = metal.turned(0xb28c5f)
export const porcelain = metal.ceramic(0xb8c0bd)
export const shade = metal.carbon(0x212c30)
export const amber = metal.stripe(0xc99447)
export const quartz = metal.optic(0xb8e5e8)

// The riser body passes through separate machined pressure flanges.
// In a three-way joint the main bore continues inside the cast elbow.
export function riser(d: Yard, x: number, z: number, bottom: number, top: number, r: number, coat: Coating) {
  const { t, mid, fine } = d
  const n = fine ? 18 : mid ? 12 : 8
  t.pipe(coat, [x, bottom, z], [x, top, z], r, n)
  if (!mid) return
  const count = Math.max(2, Math.round((top - bottom) / (r * 7)))
  for (let j = 0; j < count; j++) {
    const y = bottom + (top - bottom) * (j + .5) / count
    t.pipe(rib, [x, y - r * .273, z], [x, y + r * .273, z], 1.209 * r, n)
    if (fine) t.pipe(j % 3 ? nickel : d.feature, [x, y - r * .089, z], [x, y + r * .064, z], 1.236 * r, n)
  }
}

// A vacuum vessel with a circular pressure wall, folded insulation
// blanket and a smaller cylindrical return neck above the head.
export function receiver(d: Yard, x: number, y: number, z: number, h: number,
  r: number, coat: Coating, jacket: Coating) {
  const { t, box, mid, fine } = d
  const n = fine ? 40 : mid ? 20 : 12
  const at: V = [x, y, z]
  t.turn(coat, at, [
    [0, 0], [0, .71 * r], [.29 * r, r], [h - .46 * r, r],
    [h - .137 * r, .677 * r], [h - .137 * r, .347 * r], [h, .347 * r], [h, 0],
  ], n, [Y, Z, X])
  for (const u of [.189, .793]) {
    const a = y + u * h
    t.pipe(jacket, [x, a - .128 * r, z], [x, a + .128 * r, z], r * 1.073, n)
    if (mid) t.pipe(nickel, [x, a - .036 * r, z], [x, a + .036 * r, z], r * 1.099, n)
  }
  if (!mid) return
  // Bearing shoe and two external tension rails. The middle belt is
  // split either side of the manhole for a hinged removal clearance.
  t.pipe(rib,[x,y+.097*r,z],[x,y+.284*r,z],1.036*r,n)
  t.pipe(weld,[x,y+.21*r,z],[x,y+.249*r,z],1.066*r,n)
  const v = y + h*.485
  for (const s of sides) {
    box(rib, x + .667*r*s, v, z + .727*r, .128*r, h*.774, r*.189, .3)
    box(d.lip, x + .667*r*s, v, z + .809*r, .049*r, h*.467, r*.071)
    for (const u of [.312, .684]) {
      const a = y+u*h
      box(jacket, x+.667*r*s, a, z+.799*r, .204*r, .137*r, .17*r, .247)
      if (fine) t.pipe(zinc,[x+.667*r*s,a,z+.859*r],[x+.667*r*s,a,z+.916*r],.043*r,6)
    }
    if (!fine) continue
    const a = x+s*.924*r
    t.pipe(d.dry ? brass : trace,[a,y+.208*h,z+.386*r],[a,y+.774*h,z+.386*r],.066*r,10)
    for (const u of [.284, .512, .709]) {
      const z0 = z+.386*r
      t.pipe(weld,[a,y+u*h-.057*r,z0],[a,y+u*h+.057*r,z0],.095*r,10)
    }
  }
  // Removable head with a bolted flange, a deep valve seat and a
  // differently protected service plug on each operating line.
  const atPort: V = [x,v,z]
  t.pipe(shade,[x,v,z+.84*r],[x,v,z+1.219*r],.443*r,n)
  t.band(jacket,atPort,1.106*r,1.274*r,.488*r,.298*r,.028*r,fine ? 36 : 24,[Z,X,Y])
  t.pipe(d.dry ? rib : trace,[x,v,z+1.179*r],[x,v,z+1.254*r],.286*r,n)
  if (d.dry) {
    t.band(amber,atPort,1.235*r,1.322*r,.267*r,.204*r,.011*r,24,[Z,X,Y])
    for (let j=-2; j<=2; j++)
      box(weld,x,v+j*.071*r,z+1.316*r,(j%2 ? .461 : .442)*r,.033*r,.088*r)
  } else if (d.ice) {
    t.pipe(porcelain,[x,v,z+1.232*r],[x,v,z+1.342*r],.24*r,n,.185*r)
    box(trace,x,v,z+1.361*r,.25*r,.082*r,.076*r)
    box(quartz,x+.061*r,v,z+1.413*r,.064*r,.047*r,.046*r)
  } else {
    t.pipe(nickel,[x,v,z+1.204*r],[x,v,z+1.337*r],.188*r,8)
    box(amber,x,v+.125*r,z+1.356*r,.111*r,.422*r,.081*r,.17)
  }
  if (!fine) return
  for (let i=0; i<10; i++) {
    const u = x+r*.39*Math.cos(i*Math.PI/5)
    const a = v+r*.39*Math.sin(i*Math.PI/5)
    t.pipe(zinc,[u,a,z+1.245*r],[u,a,z+1.321*r],r*.048,6)
  }
  for (const a of [.348, .623]) {
    const u = y+a*h
    t.pipe(jacket,[x,u-.034*r,z],[x,u+.034*r,z],1.016*r,n)
  }
}

// Upper lip, curb and tubular return on an outward facing service walk.
export function walk(d: Yard, x: number, y: number, z: number, run: number) {
  const { box, t, mid, fine } = d
  box(rib, x, y - 1.245, z, run, 2.49, 5.36, .382)
  box(weld, x, y + .016, z + 2.403, run - .69, .632, .714)
  if (!mid) return
  const n = Math.ceil(run / 5.6)
  for (let i = 0; i < n; i++) {
    const u = x + (i + .5 - n / 2) * (run - .95) / n
    box(i % 5 ? steelPost : amber, u, y + .835, z + 2.396, .277, 1.576, .26)
  }
  t.pipe(steelPost, [x - run * .5 + .431, y + 1.61, z + 2.397],
    [x + run * .5 - .431, y + 1.61, z + 2.397], .163, fine ? 8 : 5)
  if (fine) box(nickel, x + .08, y + .928, z + 2.445, run - 1.121, .14, .189)
}
const steelPost = metal.satin(0x6a7879)

export function pallet(d: Yard, x: number, y: number, z: number, coat: Coating, sealed: boolean) {
  const { box, fine, mid } = d
  box(ink, x, y + .589, z, 9.719, 1.439, 21.748, .338)
  box(coat, x, y + 5.36, z, 9.337, 8.692, 20.394, .656)
  if (!mid) return
  for (const s of sides) {
    // Twist-lock rails, latches and lifting eyes have separate metal
    // stock from the replaceable panels. Keep the top stacking plane.
    box(shade, x+4.379*s, y+9.437, z, 1.083, .944, 20.63)
    box(sealed ? amber : nickel, x+4.717*s, y+7.493, z, .357, .928, 19.814)
    for (const k of sides) box(weld, x + 4.406 * k, y + 5.417, z + s * 9.944,
      .797, 9.266, .949, .154)
    box(rib, x, y + 5.436, z + s * 10.05, 8.196, 7.894, .681, .198)
    if (sealed) box(d.lip, x, y + 5.512, z + s * 10.377, 7.461, 5.264, .342)
    if (!fine) continue
    for (const q of sides) {
      box(nickel, x+q*2.836, y+5.444, z+s*10.481, .276, 6.475, .323)
      box(amber, x+q*2.836, y+4.38, z+s*10.674, 1.736, .687, .412)
      box(ink, x+q*2.615, y+9.724, z+s*6.85, 2.473, .348, 1.426)
    }
    if (sealed) {
      box(shade, x-.378, y+6.611, z+s*10.589, 3.618, 1.592, .372)
      box(porcelain, x-.944, y+6.732, z+s*10.804, 1.57, .818, .248)
    }
    box(weld,x,y+9.547,z+s*1.558,8.14,.737,.801)
    for (let i = -2; i <= 2; i++) {
      if (!sealed) box(coat, x + 1.36 * i, y + 5.522, z + s * 10.458, .99, 6.613, .389, .089)
      box(i % 2 ? alloyPost : coat, x + s * 4.623, y + 5.41, z + i * 3.33, .496, 7.716, .757)
    }
  }
}
const alloyPost = metal.satin(0x7d7b6e)

// Small bulkhead light. The mounting plane is z. The packed heater on
// Frost protects the glass, while the mill uses a cast impact guard.
export function inspection(d: Yard, x: number, y: number, z: number, width: number) {
  const { box, mid, fine, dry, ice } = d
  const light = ice ? quartz : d.light
  box(ink, x, y, z + .633, width + 1.46, 2.714, 1.757, mid ? .279 : 0)
  box(light, x, y - .163, z + 1.567, width, 1.025, .544)
  d.g.lamp([x, y - .163, z + 1.871], light[0], Math.min(4.82, width * .381))
  if (!mid) return
  box(dry ? basalt : d.lip, x, y + 1.136, z + 1.638, width + 1.836, .623, 1.328, .129)
  if (ice) box(trace, x, y - 1.011, z + 1.403, width + .677, .513, 1.194)
  if (!fine) return
  const n = Math.max(2, Math.ceil(width / (dry ? 2.14 : 4.42)))
  for (let j = 0; j < n; j++) {
    const u = x + (j + .5 - .5 * n) * width / n
    box(dry ? weld : shade, u, y - .12, z + 1.759, dry ? .361 : .184, 2.119, .723)
  }
}

// Cast plant ID with a narrow removable classification tab. The projecting
// type returns into its panel. The studs and the index point stay unlit.
export function tag(d: Yard, word: string, x: number, y: number, z: number, w: number, h: number) {
  if (!d.mid) return
  slab(d, [x, y, w, h, .163 * h], z - .369, z + 1.176, shade, .37, weld)
  const u = x - w * .5 + h * .29
  slab(d, [u, y, h * .254, h * .693, .106 * h], z + 1.083, z + 1.363, amber, .071)
  legend(d, word, x + h * .097, y, z + 1.196, w - .97 * h, .737 * h, porcelain)
  if (d.fine) for (const s of sides) {
    const a = x + .5 * w - h * .19
    const v = y + s * h * .246
    d.t.pipe(nickel, [a, v, z + 1.105], [a, v, z + 1.497], h * .043, 6)
  }
}
