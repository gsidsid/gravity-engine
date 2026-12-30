import type { Site } from '../valley/frame'
import { tile } from '../../port/kit'
import { type Coating, type V, Y, mul, sub, unit } from '../../vessel/geometry'

export type Skin = Coating | { edge: Coating; facing: number }
export type Shape = 'workshop' | 'dock' | 'stove' | 'air' | 'quench' | 'rail' | 'hoist'
const down: V = [0, -1, 0]

// The same panels can be shop-tested before they go on a girder or a
// stone foundation. A deep cut returns at 45 degrees, then turns square.
// Nothing projects through a roof, jamb, door guide or borrowed airspace.
export function pier(b: Site, q: V[], n: V, m: Skin, profile: Shape) {
  const { t, p, g, ice, dry, fine, mid } = b
  const l = q[3], r = q[2], run = sub(r, l)
  const length = Math.hypot(...run), h = q[0][1] - l[1]
  const occupied = 'facing' in m
  const facing = occupied ? m.facing : 0
  const stock = occupied ? m.edge : m
  if (h < 3.25 || length < 9.8) {
    if (occupied) g.sheet(facing, 0xc6d1cf, q, n)
    else t.face(q, stock, n)
    return
  }

  const along = unit(run), inward = mul(along, -1)
  const at = (x: number, y: number, z: number): V =>
    [l[0] + along[0] * x - n[0] * z, l[1] + y, l[2] + along[2] * x - n[2] * z]
  const rect = (a: number, c: number, low: number, high: number, z: number) =>
    [at(a, high, z), at(c, high, z), at(c, low, z), at(a, low, z)]
  const face = (paint: Coating, a: number, c: number, low: number, high: number, z = 0) =>
    t.face(rect(a, c, low, high, z), paint, n)
  const skirt = (u: V[], v: V[], up: V, right: V, bottom: V, left: V, paint: Coating) => {
    const axes = [up, right, bottom, left]
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) & 3
      t.face([u[i], u[j], v[j], v[i]], paint, axes[i])
    }
  }

  const exchange = profile === 'air' || profile === 'quench'
  const cargo = profile === 'dock' || profile === 'rail'
  const hot = profile === 'stove'
  const side = !!n[0], base = l[1] < 2
  const tall = h > (exchange ? 12 : 24)
  const pitch = occupied ? 14.5 : cargo ? 22 : exchange ? (side ? 15 : 12) : hot ? 13 : 17.5
  const count = Math.max(1, Math.min(10, Math.round(length / pitch)))
  const span = length / count
  const bond = Math.min(0.188 * span, occupied ? (ice ? 1.88 : 1.3) : cargo ? 2.41 : ice ? 1.72 : 1.08)
  const foot = Math.min(h * 0.19, base ? 2.37 : tall ? 1.98 : 0.92)
  const head = h - Math.min(h * 0.167, tall ? (ice ? 2.23 : 1.67) : 0.89)
  const tint = ice ? 0xafbdc5 : dry ? 0xb1987d : 0x879995
  const colour = ice ? 0xcad7de : dry ? 0xd8cbb4 : 0xc5d4cf
  const blade = ice ? b.zinc : dry ? b.brick : b.rail
  const depth = Math.min((head - foot) * 0.162, occupied ? (dry ? 1.49 : 0.848) : tall ? 1.17 : 0.771)
  const rebate = Math.min(depth * 0.437, ice ? 0.243 : 0.316)
  const dTop = hot ? p.frame : ice ? p.flank : stock
  const dBase = base ? b.retaining : p.frame

  // Even on approach there is a dark course under the coping and solid
  // bearing between lights. Limit extra openings on blind factory walls.
  face(dBase, 0, length, 0, foot)
  face(dTop, 0, length, head, h)
  if (!mid && !occupied && !tall) {
    face(stock, 0, length, foot, head)
    return
  }
  for (let k = 0; k <= count; k++) {
    const x = k * span
    face(stock, Math.max(0, x - bond), Math.min(length, x + bond), foot, head)
  }
  for (let k = 0; k < count; k++) {
    const a = k * span + bond, c = (k + 1) * span - bond
    const chiller = !occupied && (exchange || (cargo ? side : tall) || (k === 0 && count > 3))
    const bay = cargo && !side && base && !occupied && k !== 0 && k + 1 < count
    const slot = occupied ? facing : bay ? tile.shutter : chiller ? tile.vent : tile.cladding
    if (!mid) {
      if (occupied || chiller) g.sheet(slot, occupied ? colour : tint, rect(a, c, foot, head, 0), n)
      else face(p.flank, a, c, foot, head)
      continue
    }
    const u = a + rebate, v = c - rebate, low = foot + rebate, high = head - rebate
    const lane = rect(u, v, low, high, rebate)
    skirt(rect(a, c, foot, head, 0), lane, n, n, n, n, ice ? b.zinc : p.flank)
    skirt(lane, rect(u, v, low, high, depth), down, inward, Y, along, p.dark)
    const d = high - low, width = v - u
    if (occupied || bay) {
      // The sill serves as a runoff tank in the valley and as the air
      // return for the insulated window wall on the coast.
      const toe = low + d * (bay ? 0.072 : ice ? 0.246 : dry ? 0.183 : 0.159)
      const lintel = high - d * (dry ? 0.196 : 0.124)
      face(p.rib, u, v, low, toe, depth)
      face(ice ? p.flank : p.frame, u, v, lintel, high, depth)
      g.sheet(slot, occupied ? colour : tint, rect(u, v, toe, lintel, depth), n)
      if (fine && (dry || bay)) {
        const lip = lintel - 0.056
        const inner = depth * 0.963, outer = rebate + 0.035
        t.face([at(u, lip, outer), at(u, lip, inner), at(v, lip, inner), at(v, lip, outer)], blade, Y)
        face(p.rib, u, v, lip - 0.126, lip, outer)
        t.face([at(u, lip - 0.126, outer), at(u, lip - 0.126, inner), at(v, lip - 0.126, inner),
          at(v, lip - 0.126, outer)], p.dark, down)
      }
      continue
    }
    if (!chiller) {
      // Hot faces use unpierced refractory sheets. Vertical breaks align
      // to the main frames, with a rail between the replacement leaves.
      const joint = u + width * (hot ? 0.738 : 0.41)
      face(stock, u, joint - 0.087, low, high, depth)
      face(p.frame, joint - 0.087, joint + 0.087, low, high, depth)
      g.sheet(hot ? tile.armour : tile.service, tint, rect(joint + 0.087, v, low, high, depth), n)
      continue
    }

    // Above a furnace the dark section is the insulated plenum. The
    // exchangers have depth, and a visible upper duct behind each blade.
    const banks = Math.max(1, Math.min(5, Math.round(d / (exchange ? 12 : 16))))
    const band = d / banks
    for (let j = 0; j < banks; j++) {
      const y = low + band * j, top = y + band
      const sill = y + band * (exchange ? 0.187 : 0.353)
      const cap = top - Math.min(0.93, band * 0.137)
      const intake = !exchange || (ice && (k === 0 || k + 1 === count))
      face(intake ? p.frame : stock, u, v, y, sill, depth)
      g.sheet(intake && hot ? tile.grating : tile.vent, tint, rect(u, v, sill, cap, depth), n)
      face(blade, u, v, cap, top, depth)
      if (!fine) continue
      const blades = dry ? 5 : ice ? 2 : 3
      const dz = depth - rebate - 0.034
      for (let i = 0; i < blades; i++) {
        const z = rebate + 0.029
        const y = sill + (cap - sill) * (i + 0.56) / blades
        const thickness = Math.min(0.166, (cap - sill) / blades * 0.26)
        // A replaceable channel runs right into both jambs.
        t.face([at(u, y, z), at(v, y, z), at(v, y, z + dz), at(u, y, z + dz)], blade, Y)
        face(p.rib, u, v, y - thickness, y, z)
        t.face([at(u, y-thickness, z), at(v, y-thickness, z), at(v, y-thickness, z + dz),
          at(u, y-thickness, z + dz)], p.dark, down)
      }
    }
  }
}
