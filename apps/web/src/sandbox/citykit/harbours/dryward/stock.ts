import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { X, Y, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { jamb, legend, pad, slab } from '../../fabric/armour'

// Copper's dry docks are built in basalt aggregate. The castings are
// recovered steel, with an oxide coat only on the demountable parts.
export const concrete = metal.grit(0x635c55)
export const aggregate = metal.grit(0x847363)
export const scale = metal.carbon(0x373535)
export const mill = metal.satin(0x766e62)
export const porcelain = metal.ceramic(0xc5b9a1)
export const redLead = metal.enamel(0x743829)
export const redOxide = metal.enamel(0x994e35)
export const refractory = metal.grit(0x634339)
export const steel = metal.turned(0x948779)
export const wash = metal.enamel(0x405454)
export const bronze = metal.turned(0xb08554)
export const warning = metal.stripe(0xc79143)
export const sodium = metal.optic(0xffaf51)
export const azure = metal.optic(0x91d6df)
export const grating = metal.grate(0x48484a)

// A wired fitting with a visor, a separate lens and a contact strip.
// The optional light is measured from the same socket as the lens.
export function dockLight(d: Yard, x: number, y: number, z: number, w: number, colour = d.light, glow = 0) {
  const { box, mid } = d
  box(ink, x, y, z + 0.64, w + 2.73, 4.21, 3.16, mid ? 0.38 : 0)
  box(colour, x, y - 0.61, z + 2.27, w, 1.39, 0.71)
  if (mid) box(mill, x, y + 1.41, z + 2.31, w + 3.37, 1.13, 2.78)
  if (glow) d.g.lamp([x, y - 0.61, z + 2.71], colour[0], glow)
}

export function mark(d: Yard, word: string, x: number, y: number, z: number, w: number, h: number) {
  slab(d, [x, y, w, h, h * 0.17], z - 1.16, z + 3.34, scale, 1.13, steel)
  legend(d, word, x, y, z + 3.36, w * 0.87, h * 0.68, porcelain)
  if (!d.mid) return
  for (const s of sides)
    d.box(steel, x + s * (w / 2 - h * 0.12), y, z + 3.32, 1.28, h * 0.49, 0.65)
}

// Cassette of dust filters. Each channel has a real throat, a drip
// edge and a raised split leaf. Returns stop within the shield frame.
export function filter(d: Yard, x: number, y: number, z: number, w: number, h: number, n: number) {
  const { t, box, mid, fine } = d
  const e = Math.min(w, h) * 0.13
  const r = Math.min(e, 5)
  slab(d, [x, y, w, h, e], z - 1.8, z + 0.86, ink)
  jamb(d, [x, y, w + 0.6, h + 0.6, e], z + 0.23, 5.92, r, mill)
  const count = mid ? n : Math.min(n, 3)
  for (let i = 0; i < count; i++) {
    const pitch = (h - 2.47 * r) / count
    const v = y + (i - (count - 1) / 2) * pitch
    const span = i && i + 1 < count ? w - 2 * r - 0.42 : w - 2 * e - 1.19
    box(i ? d.service : steel, x, v, z + 2.41, span, pitch * 0.43, 4.71)
    if (fine) box(i % 3 ? mill : d.lip, x, v - pitch * 0.17, z + 4.86, span - 0.91, 0.56, 0.94)
  }
  if (!mid) return
  for (const s of sides) {
    box(rib, x + s * w * 0.213, y, z + 4.72, 1.72, h - 1.82 * r, 2.63)
    if (fine)
      for (const q of sides) {
        const a = x + s * (w / 2 - r * 0.59), b = y + q * h * 0.27
        t.pipe(zinc, [a, b, z + 4.78], [a, b, z + 6.89], r * 0.24, 8)
      }
  }
}

// Roof exchanger panels are dimensioned from the shaft centre. Flat
// lids leave the opening under each guard visible from a steep approach.
export function roofRack(d: Yard, x: number, y: number, z: number, w: number, v: number, n: number) {
  pad(d, x, z, w, v, y - 2.61, y + 8.39, 8.76, mill, 1.74)
  pad(d, x, z, w - 12.28, v - 12.52, y + 6.73, y + 10.84, 6.31, ink)
  const count = d.mid ? n : Math.min(5, n)
  for (let k = 0; k < count; k++) {
    const p = (w - 19.3) / count, a = x + p * (k - (count - 1) / 2)
    d.box(k % 4 ? scale : d.lip, a, y + 12.46, z, p * 0.68, 4.96, v - 19.71)
    if (d.fine) d.box(steel, a, y + 14.81, z, 0.84, 1.19, v - 21.34)
  }
  if (d.mid)
    for (const s of sides)
      d.box(d.spine, x, y + 15.41, z + s * v * 0.26, w - 14.97, 2.81, 2.29)
}

export function axle(d: Yard, x: number, y: number, z: number, r: number) {
  const { t, fine, mid } = d
  const n = fine ? 36 : mid ? 24 : 16
  t.turn(steel, [x, y, z], [[-4, r], [3.76, r], [5, r - 1.24], [5, r * 0.56],
    [9, r * 0.56], [9, 0]], n, [Z, X, Y])
  t.pipe(scale, [x, y, z + 8.16], [x, y, z + 10.71], r * 0.39, n)
  if (!mid) return
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, u = x + Math.cos(a) * r * 0.76, v = y + Math.sin(a) * r * 0.76
    t.pipe(i % 2 ? zinc : bronze, [u, v, z + 4.27], [u, v, z + 6.31], r * 0.062, fine ? 8 : 6)
  }
}
