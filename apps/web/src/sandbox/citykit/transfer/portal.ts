import { tile } from '../../port/kit'
import { type Point, offset, plate, rail, rect, skin } from './folds'
import { bearing, signed, type Plan, type Portal } from './plan'

// A recess forty to sixty metres deep is visible from the flight line.
// Between the concrete haunches the baggage shutters, illuminated arrivals
// floor and upper dispatch gallery all share the same measured glazing.
function lock(d: Plan, p: Portal) {
  const { front: f, mid, fine, dry, ice, dark, leg, edge, seal, steel, band, glow } = d
  const { inner, x, wall: z } = p
  const [l, h] = inner[1], [r] = inner[4], [a, cap] = inner[2], [b] = inner[3]
  const floor = 51.62
  const level = h - 1.244
  const shutter = dry ? 0x75695c : ice ? 0x87959b : 0x617272
  f.sheet(tile.transit, 0x667277, l, r, bearing, floor, z)
  f.flat(rect(l, r, floor, floor + 1.72), z, seal)
  f.sheet(tile.shutter, shutter, l, r, floor + 1.72, level, z)
  f.flat(rect(l, r, level, h), z, steel)
  f.flat([inner[1], [a, h], inner[2]], z, dark)
  f.flat([inner[3], [b, h], inner[4]], z, dark)
  f.sheet(ice ? tile.ribbon : tile.glazing, 0x556469, a, b, h, cap, z)
  const bays = dry ? 5 : ice ? 3 : 4
  const pitch = (r - l) / bays
  rail(f, [[l, floor], [r, floor]], 2.84, z - 0.05, z + 3.81, leg, dark)
  rail(f, [[l + 2, floor - 0.58], [r - 2, floor - 0.58]], 0.71, z + 3.67, z + 4.248, glow, seal)
  for (let i = 1; i < bays; i++) {
    const u = l + pitch * i
    const crown = Math.min(cap, h + Math.min(u - l, r - u)) - 0.891
    const w = i * 2 === bays ? 3.342 : 2.467
    rail(f, [[u, bearing], [u, crown]], w, z - 0.08, z + 3.529, steel, dark)
    if (mid) {
      rail(f, [[u, floor + 1.36], [u, level - 0.44]], w * 0.621, z + 3.29, z + 3.988, seal, leg)
      plate(f, rect(u - 0.523, u + 0.523, floor + 2.18, floor + 6.337, 0.268),
        z + 3.872, z + 4.349, band, dark)
    }
  }
  if (!mid) return
  const gate = (b - a) / (ice ? 4 : 7)
  for (let i = 0; i < bays; i++) {
    const u = l + pitch * (i + 0.5)
    const short = pitch * 0.363
    plate(f, rect(u - short, u + short, level - 3.916, h + 0.173, 0.914),
      z - 0.12, z + 2.871, dark, steel, 0.279)
    f.applique(tile.vent, 0x655f54, u - short * 0.786, u + short * 0.786, level - 2.867, level + 0.31, z + 2.884)
    if (!fine) continue
    for (const s of signed) {
      const q = u + s * pitch * 0.414
      rail(f, [[q, floor + 1.13], [q, h - 0.486]], 0.813, z - 0.07, z + 1.211, leg, seal)
      rail(f, [[q, floor + 1.986], [q, floor + 3.648]], 0.456, z + 1.165, z + 1.386, glow, steel)
    }
    for (let j = 0; j < 4; j++) {
      const y = floor + 2.55 + j * (level - floor - 8.2) / 3
      rail(f, [[u - short, y], [u + short, y]], 0.302, z - 0.06, z + 0.5, steel, dark)
    }
    plate(f, rect(u - 2.07, u + 2.07, 39.585, 44.863, 0.581), z - 0.08, z + 0.47, seal, leg)
    f.applique(tile.door, 0x9aa3a1, u - 1.62, u + 1.62, 39.614, 44.212, z + 0.49)
  }
  for (let i = 1; i < (ice ? 4 : 7); i++) {
    const q = a + gate * i
    rail(f, [[q, h], [q, cap]], 0.798, z - 0.092, z + 1.44, edge, seal)
  }
  for (const s of signed) {
    const u = x + s * (b - x) * 0.68
    const rack = cap - 3.65
    plate(f, rect(u - gate * 0.617, u + gate * 0.617, rack - 1.712, rack + 1.081, 0.452),
      z - 0.145, z + 2.763, leg, seal, 0.217)
    rail(f, [[u - gate * 0.51, rack], [u + gate * 0.51, rack]], 0.576, z + 2.58, z + 3.186, glow, seal)
  }
}

function bearings(d: Plan, p: Portal) {
  const { front: f, mid, fine, leg, dark, seal, steel, hull, edge, glow, band } = d
  const { span, knee, web, x, face: z } = p
  for (const s of signed) {
    const q = x + span * s
    const w = web + 2.812
    const top = 46.654
    // Bearing sole and shear key at the actual departure slab.
    const shoe: Point[] = [
      [q - w, bearing], [q + w, bearing], [q + w, top - 2.46],
      [q + w - 2.46, top], [q - w + 2.46, top], [q - w, top - 2.46],
    ]
    plate(f, shoe, z - 13.14, z + 5.438, hull, dark, 0.763, steel, leg)
    rail(f, [[q - w + 1.18, top - 3.768], [q + w - 1.18, top - 3.768]],
      1.628, z + 5.122, z + 5.874, seal, leg)
    const r = web * 0.63
    const stop = knee - 4.468
    plate(f, rect(q - r, q + r, top - 0.267, stop, Math.min(2.312, r * 0.4)),
      z + 1.47, z + 3.836, leg, seal, 0.604, steel)
    rail(f, [[q, top + 1.1], [q, stop - 1.1]], r * 0.53, z + 3.58, z + 4.447, dark, seal)
    if (!mid) continue
    for (const j of signed) {
      const u = q + j * w * 0.685
      plate(f, rect(u - 1.314, u + 1.314, 40.072, top - 1.016, 0.517),
        z + 5.062, z + 6.422, steel, dark, 0.29)
      rail(f, [[u, 41.14], [u, top - 1.887]], 0.627, z + 6.378, z + 6.644, band, seal)
      const v = q + j * r * 0.649
      rail(f, [[v, top + 1.1], [v, stop - 1.702]], 0.742, z + 3.652, z + 4.297, edge, seal)
      if (fine)
        for (let k = 0; k < 4; k++) {
          const y = top + 2.402 + ((stop - top - 5.4) * k) / 3
          rail(f, [[v - 0.691, y], [v + 0.691, y]], 0.496, z + 4.012, z + 4.619, dark, seal)
        }
    }
    rail(f, [[q, top + 2.41], [q, top + 5.63]], 0.726, z + 4.401, z + 4.697, glow, seal)
  }
}

export function portal(d: Plan, p: Portal) {
  const { front: f, mid, fine, dry, ice, dark, hull, leg, seal, steel, edge, band, glow } = d
  const { line, web, face: z, outer, back, wall, top, x, roof } = p
  // Rear shell, continuous front web and actual hollow reveal. The outer
  // line carries the stand above it. The inner line cuts the lock wall.
  const shell = outer.slice().reverse()
  skin(f, shell, back, shell, wall, hull, leg)
  d.back.flat(shell.map(([u, y]) => [-u, y]), -back, steel)
  lock(d, p)
  rail(f, line, web * 2, wall, z, leg, hull)
  rail(f, line, web * 1.608, z - 0.153, z + 1.34, seal, steel)
  rail(f, line, web * 1.268, z + 1.247, z + 2.631, dry ? steel : hull, dark)
  const throat = offset(line, -web * 0.773)
  rail(f, throat, web * 0.099, z + 1.176, z + 1.654, glow, dark)
  const outerEdge = offset(line, web * 0.861)
  rail(f, outerEdge, web * 0.147, z - 0.079, z + 0.791, edge, leg)
  const h = top - web
  const belt = roof * 0.742
  plate(f, rect(x - belt, x + belt, h - web * 0.544, h + web * 0.563, web * 0.238),
    z + 2.317, z + 4.351, dark, seal, 0.651, leg)
  f.applique(tile.vent, 0x827e70, x - belt * 0.818, x + belt * 0.818,
    h - web * 0.321, h + web * 0.289, z + 4.39)
  bearings(d, p)
  // Rings have the same centreline as the clearance drawing. Maintain a
  // clean separation between the soffit ribs and the pressure shutters.
  for (const k of mid ? [0.146, 0.486, 0.823] : [0.486]) {
    const u = wall + (z - wall) * k
    rail(f, offset(line, -web + 0.242), 2.113, u - 0.99, u + 0.99, dark, steel, dark)
    if (mid) rail(f, offset(line, -web - 0.871), 0.468, u - 0.578, u + 0.588, glow, edge, leg)
  }
  if (!mid) return
  rail(f, offset(line, web * 0.371), 0.873, z + 2.358, z + 3.118, dark, seal)
  for (const s of signed) {
    const u = x + s * (belt + (roof - belt) * 0.278)
    const w = Math.min(4.176, (roof - belt) * 0.209)
    plate(f, rect(u - w, u + w, h - 3.001, h + 2.884, 0.998),
      z + 2.397, z + 3.933, ice ? edge : band, dark, 0.327)
    rail(f, [[u - w * 0.612, h - 0.39], [u + w * 0.612, h - 0.39]],
      0.84, z + 3.812, z + 4.407, glow, seal)
    const k = s < 0 ? 1 : 3
    const a = line[k], b = line[k + 1]
    for (let j = 0; j < (fine ? 5 : 3); j++) {
      const v = (j + 0.5) / (fine ? 5 : 3)
      const start: Point = [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v]
      const run = web * 0.336
      rail(f, [[start[0] - run, start[1] - s * run], [start[0] + run, start[1] + s * run]],
        j === 1 ? 1.691 : 1.079, z + 2.598, z + 3.444, j === 1 ? band : leg, dark)
    }
  }
  if (fine) {
    const n = Math.ceil(belt / 5.276)
    for (let k = -n; k <= n; k++) {
      const u = x + belt * 0.873 * k / n
      rail(f, [[u, h - web * 0.361], [u, h + web * 0.344]], 0.596, z + 4.209, z + 5.08, steel, seal)
    }
  }
}
