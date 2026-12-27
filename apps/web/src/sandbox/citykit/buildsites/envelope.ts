import { tile } from '../../port/kit'
import { bearings, core, floors, hoistRail, type Plate } from './structure'
import { bone, chalk, coal, deck, hazard, iron, rail, sides, zinc, type Yard } from './yard'

/** Close each bay independently. Installed curtain units occupy only
 * the clear opening between two structural transoms. Incomplete ranks
 * end on a mullion with the frame, deck edge and interior still visible. */
function close(q: Yard, p: Plate, low: number, high: number, stepped = false) {
  const { box, g, lod, fine, coat, post, ice, dust } = q
  const { x, z, u, v, pitch, bays } = p
  const run = (2 * u - 5.4) / bays
  for (const s of sides) {
    const b = z + s * (v - .41), edge = x + s * (u - .38)
    for (let j = 0; j < high - low; j++) {
      const base = p.low + (j + low) * pitch
      const a = base - .091, h = base + pitch - .721
      const last = high - low - 1 - j
      const length = run * (stepped && last < 3 ? bays - (3 - last) * (s > 0 ? 2 : 1) : bays)
      const x0 = x - u + 2.7, x1 = x0 + length
      const left = s > 0 ? x0 : x1, right = s > 0 ? x1 : x0
      g.sheet(tile.glazing, 0x718382, [[left, h, b], [right, h, b], [right, a, b], [left, a, b]], [0, 0, s])
      if (!stepped || last > 2 || s < 0) {
        const l = z + s * (v - 2.71), r = z - s * (v - 2.71)
        g.sheet(tile.offices, 0x979f96, [[edge, h, l], [edge, h, r], [edge, a, r], [edge, a, l]], [s, 0, 0])
      }
      if (lod) {
        box(post, (x0 + x1) * .5, h - .113, b + s * .369, length + .34, .57, .939)
        box(iron, (x0 + x1) * .5, a + .264, b + s * .235, length, .71, .67)
        if (dust || fine)
          box(ice ? bone : coat, (x0 + x1) * .5, h - .21, b + s * .732, length + .141, .18, dust ? 1.487 : .736)
      }
    }
    const h = p.low + high * pitch
    const a = p.low + low * pitch
    for (let i = 0; i <= bays; i++) {
      if (!lod && i > 0 && i < bays && i % 2) continue
      const width = i === 0 || i === bays ? 1.081 : .548
      const x1 = x - u + 2.7 + i * run
      box(i % 3 ? post : coat, x1, (a + h) * .5, b + .425 * s, width, h - a - .328, .944)
      if (fine)
        box(zinc, x1 - width * .31, (a + h) * .5, b + .872 * s, .108, h - a - .71, .124)
    }
    for (let i = 0; i <= 4; i++)
      box(coat, edge + .273 * s, (a + h) * .5, z + (i - 2) * (v - 2.772) * .5, .78, h - a - .251, .798)
  }
}

/** Scaffold hangers, counterframes, and a window installation cradle
 * picked up from temporary rails on the exposed top floor. */
function cradle(q: Yard, p: Plate) {
  const { box, rod, lod, fine, post, coat } = q
  const top = p.low + p.pitch * p.floors, b = p.z + p.v
  const x = -32, y = top - 31.36
  for (const s of sides) {
    const a = x + s * 9.13
    box(iron, a, top + .939, b - 4.486, 1.018, 1.878, 3.36)
    box(q.joint, a, top + 1.416, b - 7.971, 2.72, 2.832, 3.072)
    box(hazard, a, top + 2.137, b - 1.86, .775, .723, 12.692)
    rod(post, [a, top + 2.01, b + 3.113], [a, y + .42, b + 3.113], .156)
    if (lod) {
      rod(zinc, [a, top + 2.02, b + 2.397], [a, y + .376, b + 2.397], .116)
      box(iron, a, y + .813, b + 3.111, 1.021, 1.54, 1.49, fine ? .213 : 0)
    }
  }
  box(coat, x, y, b + 2.622, 21.326, 1.139, 3.275, lod ? .207 : 0)
  box(hazard, x, y + 1.052, b + 4.031, 21.181, 1.376, .406)
  if (lod) {
    box(chalk, x, y - .539, b + 3.246, 15.55, .255, .749)
    rail(q, x, y + .5695, b + 1.46, 20.11, false)
    if (fine) {
      for (const s of sides)
        box(coal, x + s * 10.24, y + 1.11, b + 2.65, .443, 1.438, 2.434)
    }
  }
}

export function envelope(q: Yard) {
  const { box, rod, post, lod, fine, mix, coat } = q
  const base = { x: 1, z: -4, u: 80, v: 28, low: deck, pitch: 7.2, floors: 5, bays: 14 }
  const low = floors(q, base)
  close(q, base, 1, 5)
  const main = { x: -19, z: -5, u: 45, v: 23, low, pitch: 7.2, floors: 15, bays: 8 }
  const top = floors(q, main)
  close(q, main, 0, 12, true)
  bearings(q, [-61.28, -19, 2.09, 23.27], -5, 12.88, low, top)
  core(q, -42, -6, 12, 10, 163.8)
  const east = { x: 55, z: -8, u: 20, v: 18, low, pitch: 7.2, floors: 4, bays: 4 }
  const roof = floors(q, east)
  bearings(q, [45.72, 64.22], -8, 9.62, low, roof)
  close(q, east, 0, 2)
  for (const s of sides) {
    const z = main.z + s * 20.4
    for (let j = 0; j < 6; j++) {
      const a = -29.5 + j * 10.53
      box(post, a, top + 4.53, z, 1.064, 9.06, 1.223)
      if (lod) {
        box(coat, a, top + 7.477, z, 1.288, 1.763, 1.577)
        if (fine) box(zinc, a, top + 8.446, z, 1.324, .171, 1.528)
      }
      if (j > 0 && j < 5) rod(post, [a, top + 7.19, z], [a - 10.53, top + 1.01, z], .629)
      if (s > 0 && j < 4) {
        box(iron, a, top + 7.1, -5, .813, 1.001, 41.36)
        if (lod) box(zinc, a, top + 7.61, -5, 1.028, .182, 41.694)
      }
    }
    box(q.joint, -3.175, top + 7.196, z, 53.48, 1.049, .794)
    box(mix, 55, roof + 1.394, -8 + s * 14.64, 30.95, 2.788, 1.32)
    if (lod) rail(q, -19, top, -5 + s * 22.16, 84.27)
  }
  const levels = Array.from({ length: 18 }, (_, i) => deck + (i + 1) * 7.2)
  for (const y of levels.slice(5)) {
    box(post, 6, y - .472, 21, 7.882, .922, 6.542)
    if (lod) {
      for (const s of sides) box(hazard, 6 + s * 3.839, y + .557, 21, .17, 1.226, 6.455)
    }
  }
  hoistRail(q, 6, 24, levels, 10)
  cradle(q, main)
}
