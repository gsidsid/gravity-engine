import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { type Coating, type V, Y, Z, X } from '../../../vessel/geometry'
import { legend, pad, slab, weld } from '../../fabric/armour'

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
  const n = fine ? 28 : mid ? 16 : 10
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
  const v = y + h * .485
  t.pipe(shade, [x, v, z + .83 * r], [x, v, z + 1.205 * r], r * .351, n)
  t.pipe(jacket, [x, v, z + 1.17 * r], [x, v, z + 1.254 * r], .297 * r, n)
  for (const s of sides) {
    box(rib, x + .667 * r * s, v, z + .727 * r, .128 * r, h * .774, r * .189, .3)
    box(d.lip, x + .667 * r * s, v, z + .809 * r, .049 * r, h * .467, r * .071)
  }
  if (!fine) return
  for (let i = 0; i < 10; i++) {
    const u = x + r * .246 * Math.cos(i * Math.PI / 5)
    const a = v + r * .246 * Math.sin(i * Math.PI / 5)
    t.pipe(zinc, [u, a, z + 1.221 * r], [u, a, z + 1.291 * r], r * .024, 6)
  }
}

// Oil interrupter: two bus terminals, insulating skirts and cooling
// plates bolted to the tank. Its base straddles the rack top by 0.4 m.
export function breaker(d: Yard, x: number, y: number, z: number, shell: Coating) {
  const { box, t, mid, fine } = d
  pad(d, x, z, 19.1, 26.3, y - .42, y + 2.42, 1.72, shade, .27)
  pad(d, x, z, 16.2, 23.7, y + 1.97, y + 17.42, 1.93, shell, .43)
  for (const s of sides) {
    const u = x + s * 4.63
    t.pipe(ink, [u, y + 16.72, z], [u, y + 25.683, z], 1.486, mid ? 12 : 7)
    t.pipe(brass, [u, y + 25.253, z], [u, y + 27.449, z], 1.957, mid ? 12 : 7)
    if (!mid) continue
    for (let k = 0; k < 5; k++) {
      const a = y + 18.66 + k * 1.275
      t.pipe(porcelain, [u, a, z], [u, a + .571, z], 2.296, fine ? 16 : 9, 1.956)
    }
    for (let i = 0; i < 8; i++)
      box(i % 2 ? rib : weld, x + 8.267 * s, y + 8.013, z + 2.43 * (i - 3.5),
        3.226, 10.274, .742)
  }
  if (fine) {
    slab(d, [x, y + 7.442, 8.12, 9.73, 1.157], z + 11.318, z + 12.266, rib, .154)
    for (const j of [-1, 0, 1]) box(j === 0 ? amber : nickel, x, y + 7.373 + 1.433 * j,
      z + 12.246, 5.391, .721, .236)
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
    for (const k of sides) box(weld, x + 4.406 * k, y + 5.417, z + s * 9.944,
      .797, 9.266, .949, .154)
    box(rib, x, y + 5.436, z + s * 10.05, 8.196, 7.894, .681, .198)
    if (sealed) box(d.lip, x, y + 5.512, z + s * 10.377, 7.461, 5.264, .342)
    if (!fine) continue
    for (const q of sides) box(nickel, x + q * 2.836, y + 5.444, z + s * 10.481,
      .176, 6.475, .323)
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
