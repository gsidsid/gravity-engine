import { Inlay, type Plan, octagon } from '../../../frontage/inlay'
import { finish } from '../../../frontage/stock'
import { plating } from '../../../citykit/harbours/plating'
import { type Yard, sides } from '../works'

// The hot well, cold pavement and rim lamps all belong to the same
// plane. In particular, a wheel can cross a tie-down without a step.
export const bone = 0xe9e4cd,
  rubber = 0x20262a
export function stone({ dry, ice }: Yard) {
  return {
    field: dry ? 0x938374 : ice ? 0x818e96 : 0x838b88,
    foot: dry ? 0xbaa58e : ice ? 0xa4b0b7 : 0xadb1aa,
    road: dry ? 0x5e544d : ice ? 0x4a5962 : 0x565f60,
    plate: dry ? 0x77685b : ice ? 0x67737c : 0x6c7674,
    bed: dry ? 0x514944 : ice ? 0x3f4c5b : 0x434e50,
    band: dry ? 0x833c27 : ice ? 0x2e404b : 0x125652,
    gold: dry ? 0xf5b734 : ice ? 0xff912e : 0xd69c44,
    lens: dry ? 0x92e2ee : ice ? 0xffca83 : 0x93efdd,
    lead: dry ? 0xffdb91 : ice ? 0xb4e9fe : 0xffdf98,
  }
}
type Palette = ReturnType<typeof stone>

// The folded bird from the hall is the aircraft aim point. The two
// brackets are parallel to the skids and the chevrons point towards
// the receiving apron. Different counts of flush bars identify the bays.
function target(d: Yard, p: Palette, x: number, perimeter: Plan[]) {
  const plate = new Inlay(perimeter, p.bed)
  const mark = (u: number, z: number, w: number, h: number, color: number, m = finish.paint) => {
    plate.cut(octagon(x + u, 356 + z, w / 2, h / 2, 0), color, m)
  }
  if (d.mid) {
    // Slip joints beneath the ceramic tiles. Restrict the kerfs to the
    // margins so that the centre mark stays readable from orbit.
    for (const s of sides) {
      for (const q of sides) {
        const A: Plan = [x + 12 * s, 356 + 22 * q],
          B: Plan = [x + 35 * s, 356 + 53 * q]
        plate.stroke(A, B, d.fine ? 0.104 : 0.24, rubber, finish.drainage)
        plate.stroke(
          [x + s * 37, 356 + q * 13],
          [x + s * 63, 356 + q * 22],
          0.184,
          rubber,
          finish.drainage,
        )
      }
      mark(s * 43.97, 0, 0.184, 65.1, rubber, finish.drainage)
    }
  }
  for (const s of sides) {
    const at = (u: number, v: number): Plan => [x + u * s, 356 + v]
    plate.cut([at(1.05, 17.8), at(22.2, -15.3), at(5.69, -7.05), at(1.05, 6.61)], bone)
    plate.cut([at(3.12, -7.76), at(16.69, -14.68), at(1.62, -15.05)], p.gold)
    plate.cut([at(0.02, -29.5), at(18.9, -20.5), at(18.9, -24.25), at(0.02, -34.45)], p.gold)
    mark(33.74 * s, 0, 3.61, 31.6, bone)
    mark(39.1 * s, 0, 7.2, 2.22, p.gold)
    for (const q of sides) mark(30.33 * s, q * 14.56, 8.14, 2.5, bone)
    if (d.mid) {
      for (let i = 0; i < 5; i++) mark(37.51 * s, (i - 2) * 5.63, i === 2 ? 6.15 : 2.33, 0.536, bone)
      for (const q of sides) {
        mark(30.25 * s, 18.136 * q, 6.16, 0.397, bone)
        mark(29.07 * s, 19.71 * q, 3.81, 0.342, p.gold)
      }
    }
    if (d.fine) {
      for (const q of sides) {
        mark(30.25 * s, 22.682 * q, 5.39, 2.673, rubber, finish.drainage)
        mark(30.25 * s, 22.682 * q, 4.94, 2.173, p.plate, finish.machined)
        for (let k = -4; k <= 4; k++)
          mark((30.25 + 0.475 * k) * s, 22.682 * q, 0.207, 1.603, rubber, finish.mooring)
      }
    }
  }
  for (let i = 0; i < (x < 0 ? 1 : 2); i++) {
    const z = 28.82 + i * 6.52
    mark(0, z, 19.36, 3.57, bone)
    // A phosphor core carries the bar count at night, well below the
    // intensity of the runway lamps. Wheel loads stay on the same slab.
    mark(0, z, 17.62, 1.09, p.lens, finish.signal)
  }
  for (const s of sides) {
    for (const q of sides) mark(33.74*s, q*10.43, .87, 7.84, p.lens, finish.signal)
  }
  mark(0, -43.5, 1.97, 12.26, bone)
  plate.render(d.g)
}

// The guidance symbol shares its cut edge with the clamp frame. Its
// position, bar count and local reading direction do not vary by climate.
export function landing(d: Yard, side: number) {
  const p = { ...stone(d), bone, rubber }
  target(d, p, 196 * side, plating(d, side, p))
}
